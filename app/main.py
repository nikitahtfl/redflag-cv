"""FastAPI application for RedFlag.CV — Vacancy Red-Flag & Resume Fixer."""

from __future__ import annotations

import os
from collections import defaultdict
from datetime import date
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from app.analyzer import analyze_pair
from app.pdf_utils import extract_resume_text
from app.presets import PRESETS

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = BASE_DIR / "static"

app = FastAPI(title="RedFlag.CV", version="1.0.0")

# Simple in-memory rate limiter for server-key LLM calls per IP per day
_daily_usage: dict[tuple[str, str], int] = defaultdict(int)
_analyses_count = 0


class AnalyzeRequest(BaseModel):
    vacancy: str = Field(..., min_length=25, max_length=15000)
    resume: str = Field(..., min_length=25, max_length=15000)
    mode: Literal["roast", "pro"] = "roast"
    api_key: str | None = Field(default=None, max_length=300)
    provider: str | None = Field(default=None, max_length=40)


class PromoRequest(BaseModel):
    code: str = Field(..., min_length=1, max_length=64)


@app.get("/api/health")
async def health() -> dict[str, object]:
    return {
        "status": "ok",
        "server_llm_enabled": bool(os.getenv("AI_API_KEY", "").strip()),
        "paywall_enabled": os.getenv("ENABLE_PAYWALL", "false").lower() == "true",
        "pay_link": os.getenv("PAY_LINK", "https://t.me/your_username"),
        "analyses_since_boot": _analyses_count,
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
async def analyze(request: Request, body: AnalyzeRequest) -> dict[str, object]:
    global _analyses_count

    client_ip = request.client.host if request.client else "unknown"
    today = date.today().isoformat()
    daily_limit = int(os.getenv("DAILY_FREE_LIMIT", "15"))

    # Only rate-limit when consuming the server's shared API key
    using_server_key = bool(os.getenv("AI_API_KEY", "").strip()) and not (body.api_key or "").strip()
    if using_server_key:
        if _daily_usage[(client_ip, today)] >= daily_limit:
            raise HTTPException(
                status_code=429,
                detail="Дневной лимит бесплатного AI-режима исчерпан. Вставь свой бесплатный ключ Groq/Gemini в настройках или попробуй завтра.",
            )
        _daily_usage[(client_ip, today)] += 1

    result = await analyze_pair(
        vacancy=body.vacancy.strip(),
        resume=body.resume.strip(),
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
        return {"unlocked": True, "message": "PRO-доступ активирован!"}
    raise HTTPException(status_code=400, detail="Неверный промокод.")


@app.get("/")
async def index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")
