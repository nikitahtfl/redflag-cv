"""FastAPI application for RedFlag.io — Corporate Vacancy Audit & Resume Tailoring."""

from __future__ import annotations

import os
import re
import secrets
from collections import defaultdict
from datetime import date
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, Request, Response, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

from app.analyzer import analyze_pair
from app.pdf_utils import extract_resume_text
from app.presets import PRESETS

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = BASE_DIR / "static"

app = FastAPI(title="RedFlag.io", version="2.2.0")

# Simple in-memory rate limiter for server-key LLM calls per IP per day
_daily_usage: dict[tuple[str, str], int] = defaultdict(int)
_analyses_count = 0

CONSENT_COOKIE = "rf_cookie_consent"
SESSION_COOKIE = "rf_session_id"
PREF_MODE_COOKIE = "rf_mode"

MIN_TEXT_CHARS = 25
MAX_TEXT_CHARS = 15000


def _normalize_compare(text: str) -> str:
    return re.sub(r"\s+", " ", text.strip().lower())


def _has_meaningful_words(text: str) -> bool:
    return len(re.findall(r"[A-Za-zА-Яа-яЁё]{2,}", text)) >= 3


class AnalyzeRequest(BaseModel):
    vacancy: str = Field(...)
    resume: str = Field(...)
    mode: Literal["pro", "roast"] = "pro"
    api_key: str | None = Field(default=None, max_length=300)
    provider: str | None = Field(default=None, max_length=40)

    @field_validator("vacancy", "resume", mode="before")
    @classmethod
    def strip_text(cls, value: object) -> str:
        if not isinstance(value, str):
            raise ValueError("Ожидается текстовое значение.")
        return value.strip()

    @field_validator("vacancy", "resume")
    @classmethod
    def validate_bounds(cls, value: str) -> str:
        if len(value) < MIN_TEXT_CHARS:
            raise ValueError(f"Минимальная длина текста — {MIN_TEXT_CHARS} символов (без учёта пробелов по краям).")
        if len(value) > MAX_TEXT_CHARS:
            raise ValueError(f"Текст слишком длинный: максимум {MAX_TEXT_CHARS} символов.")
        if not _has_meaningful_words(value):
            raise ValueError("Введите осмысленный текст вакансии и резюме (минимум несколько слов).")
        return value


class PromoRequest(BaseModel):
    code: str = Field(..., min_length=1, max_length=64)


class ConsentRequest(BaseModel):
    necessary: bool = True
    preferences: bool = True
    analytics: bool = False


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError) -> JSONResponse:
    """Return a clean human-readable Russian error string instead of raw Pydantic error lists."""
    errors = exc.errors()
    if errors:
        first = errors[0]
        msg = str(first.get("msg") or "Проверьте корректность введённых данных.")
        if msg.startswith("Value error, "):
            msg = msg[len("Value error, "):]
        elif "valid dictionary" in msg or "JSON decode" in msg:
            msg = "Некорректный формат запроса."
        elif "Input should be" in msg:
            msg = "Указан некорректный параметр запроса."
    else:
        msg = "Проверьте корректность введённых данных."
    return JSONResponse(status_code=422, content={"detail": msg})


def _parse_consent_cookie(raw: str | None) -> dict[str, bool] | None:
    if not raw or not raw.startswith("v1:"):
        return None
    parts = dict(item.split("=", 1) for item in raw[3:].split(",") if "=" in item)
    return {
        "necessary": True,
        "preferences": parts.get("pref") == "1",
        "analytics": parts.get("an") == "1",
    }


def _is_secure_request(request: Request) -> bool:
    proto = request.headers.get("x-forwarded-proto", request.url.scheme)
    return proto == "https"


@app.get("/favicon.ico", include_in_schema=False)
async def favicon() -> FileResponse:
    return FileResponse(STATIC_DIR / "favicon.svg", media_type="image/svg+xml")


@app.get("/api/health")
async def health() -> dict[str, object]:
    return {
        "status": "ok",
        "server_llm_enabled": bool(os.getenv("AI_API_KEY", "").strip()),
        "paywall_enabled": os.getenv("ENABLE_PAYWALL", "false").lower() == "true",
        "pay_link": os.getenv("PAY_LINK", "https://t.me/your_username"),
        "analyses_since_boot": _analyses_count,
    }


@app.get("/api/consent")
async def get_consent(request: Request) -> dict[str, object]:
    parsed = _parse_consent_cookie(request.cookies.get(CONSENT_COOKIE))
    preferred_mode = request.cookies.get(PREF_MODE_COOKIE)
    return {
        "decided": parsed is not None,
        "consent": parsed or {"necessary": True, "preferences": False, "analytics": False},
        "has_session": bool(request.cookies.get(SESSION_COOKIE)),
        "preferred_mode": preferred_mode if preferred_mode in ("pro", "roast") else "pro",
    }


@app.post("/api/consent")
async def save_consent(request: Request, response: Response, body: ConsentRequest) -> dict[str, object]:
    secure = _is_secure_request(request)
    value = f"v1:nec=1,pref={1 if body.preferences else 0},an={1 if body.analytics else 0}"
    response.set_cookie(
        key=CONSENT_COOKIE,
        value=value,
        max_age=60 * 60 * 24 * 180,
        path="/",
        samesite="lax",
        secure=secure,
        httponly=False,
    )

    if not request.cookies.get(SESSION_COOKIE):
        response.set_cookie(
            key=SESSION_COOKIE,
            value=secrets.token_urlsafe(18),
            max_age=60 * 60 * 24 * 30,
            path="/",
            samesite="lax",
            secure=secure,
            httponly=True,
        )

    if not body.preferences:
        response.delete_cookie(key=PREF_MODE_COOKIE, path="/")

    return {
        "saved": True,
        "consent": {
            "necessary": True,
            "preferences": body.preferences,
            "analytics": body.analytics,
        },
    }


@app.get("/api/presets")
async def get_presets() -> dict[str, object]:
    return {"presets": PRESETS}


@app.post("/api/parse-resume")
async def parse_resume(file: UploadFile = File(...)) -> dict[str, str]:
    data = await file.read()
    try:
        text = extract_resume_text(file.filename or "resume.txt", data)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"filename": file.filename or "resume", "text": text}


@app.post("/api/analyze")
async def analyze(request: Request, response: Response, body: AnalyzeRequest) -> dict[str, object]:
    global _analyses_count

    if _normalize_compare(body.vacancy) == _normalize_compare(body.resume):
        raise HTTPException(
            status_code=400,
            detail="В оба поля вставлен одинаковый текст. Укажите требования вакансии слева, а резюме кандидата — справа.",
        )

    client_ip = request.client.host if request.client else "unknown"
    today = date.today().isoformat()
    daily_limit = int(os.getenv("DAILY_FREE_LIMIT", "25"))

    using_server_key = bool(os.getenv("AI_API_KEY", "").strip()) and not (body.api_key or "").strip()
    if using_server_key:
        if _daily_usage[(client_ip, today)] >= daily_limit:
            raise HTTPException(
                status_code=429,
                detail="Достигнут дневной лимит бесплатных проверок. Повторите попытку завтра.",
            )
        _daily_usage[(client_ip, today)] += 1

    # Persist preferred mode cookie only if user opted into preference cookies
    parsed_consent = _parse_consent_cookie(request.cookies.get(CONSENT_COOKIE))
    if parsed_consent and parsed_consent.get("preferences"):
        response.set_cookie(
            key=PREF_MODE_COOKIE,
            value=body.mode,
            max_age=60 * 60 * 24 * 90,
            path="/",
            samesite="lax",
            secure=_is_secure_request(request),
            httponly=False,
        )

    result = await analyze_pair(
        vacancy=body.vacancy,
        resume=body.resume,
        mode=body.mode,
        api_key=body.api_key,
        provider=body.provider,
    )
    _analyses_count += 1
    return result


@app.post("/api/unlock-pro")
async def unlock_pro(body: PromoRequest) -> dict[str, object]:
    expected = os.getenv("PRO_PROMO_CODE", "WEEKEND100").strip().lower()
    if body.code.strip().lower() == expected:
        return {"unlocked": True, "message": "Доступ активирован."}
    raise HTTPException(status_code=400, detail="Неверный промокод.")


@app.get("/")
async def index(request: Request) -> FileResponse:
    res = FileResponse(STATIC_DIR / "index.html")
    if not request.cookies.get(SESSION_COOKIE):
        res.set_cookie(
            key=SESSION_COOKIE,
            value=secrets.token_urlsafe(18),
            max_age=60 * 60 * 24 * 30,
            path="/",
            samesite="lax",
            secure=_is_secure_request(request),
            httponly=True,
        )
    return res


app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")
