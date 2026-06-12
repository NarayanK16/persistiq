"""Local file persistence helpers for bulk upload data and prediction outputs."""

import json
import os
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = BASE_DIR / "data"
BULK_DIR = DATA_DIR / "bulk"
BULK_INPUT_DIR = BULK_DIR / "input"
BULK_OUTPUT_DIR = BULK_DIR / "results"
BULK_META_DIR = BULK_DIR / "metadata"

for path in (BULK_INPUT_DIR, BULK_OUTPUT_DIR, BULK_META_DIR):
    path.mkdir(parents=True, exist_ok=True)


def _timestamp() -> str:
    return datetime.utcnow().strftime("%Y%m%d%H%M%S")


def save_bulk_input_csv(filename: str, content: bytes) -> str:
    safe_name = Path(filename).name
    dest = BULK_INPUT_DIR / f"{_timestamp()}_{uuid.uuid4().hex}_{safe_name}"
    dest.write_bytes(content)
    return str(dest)


def save_bulk_result(upload_id: str, results: list[dict], summary: dict, errors: list[dict], metadata: dict) -> str:
    dest = BULK_OUTPUT_DIR / f"{upload_id}.json"
    payload: dict[str, Any] = {
        "upload_id": upload_id,
        "saved_at": datetime.utcnow().isoformat() + "Z",
        "metadata": metadata,
        "summary": summary,
        "errors": errors,
        "results": results,
    }
    dest.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return str(dest)


def save_bulk_metadata(upload_id: str, metadata: dict) -> str:
    dest = BULK_META_DIR / f"{upload_id}.json"
    dest.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    return str(dest)
