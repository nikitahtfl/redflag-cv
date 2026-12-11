"""Utilities for extracting plain text from uploaded PDF, TXT, or Markdown resumes."""

from io import BytesIO
from pypdf import PdfReader

MAX_FILE_BYTES = 5 * 1024 * 1024  # 5 MB safety limit
MAX_EXTRACTED_CHARS = 18000


def extract_resume_text(filename: str, data: bytes) -> str:
    """Extract readable text from an uploaded resume file."""
    if not data:
        raise ValueError("Файл пустой.")
    if len(data) > MAX_FILE_BYTES:
        raise ValueError("Файл слишком большой (максимум 5 МБ).")

    lower = (filename or "").lower()
    if lower.endswith(".pdf"):
        try:
            reader = PdfReader(BytesIO(data))
            pages = [page.extract_text() or "" for page in reader.pages[:15]]
            text = "\n".join(pages).strip()
        except Exception as exc:
            raise ValueError(f"Не удалось прочитать PDF: {exc}") from exc
        if not text:
            raise ValueError(
                "В PDF нет текстового слоя (похоже на скан/картинку). Скопируйте текст резюме вручную."
            )
        return text[:MAX_EXTRACTED_CHARS]

    if lower.endswith((".txt", ".md", ".rtf", ".csv")):
        for encoding in ("utf-8", "cp1251", "latin-1"):
            try:
                text = data.decode(encoding).strip()
                if text:
                    return text[:MAX_EXTRACTED_CHARS]
            except UnicodeDecodeError:
                continue
        raise ValueError("Не удалось распознать кодировку текстового файла.")

    raise ValueError("Поддерживаются только файлы .pdf, .txt и .md.")
