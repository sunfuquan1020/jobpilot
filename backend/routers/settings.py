"""Runtime AI-service settings: persisted to data/settings.json and applied to os.environ."""
import json
import os
from pathlib import Path

from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter(prefix="/settings", tags=["settings"])

SETTINGS_FILE = Path(__file__).parent.parent / "data" / "settings.json"

ENV_KEYS = {
    "ai_provider": "AI_PROVIDER",
    "ollama_url": "OLLAMA_URL",
    "ollama_model": "OLLAMA_MODEL",
    "anthropic_api_key": "ANTHROPIC_API_KEY",
    "openai_api_key": "OPENAI_API_KEY",
}

VALID_PROVIDERS = {"ollama", "claude", "openai"}


class SettingsResponse(BaseModel):
    ai_provider: str
    ollama_url: str
    ollama_model: str
    has_anthropic_key: bool
    has_openai_key: bool


class SettingsUpdate(BaseModel):
    ai_provider: str | None = None
    ollama_url: str | None = None
    ollama_model: str | None = None
    anthropic_api_key: str | None = None
    openai_api_key: str | None = None


def load_settings_into_env() -> None:
    """Called at startup: file settings override .env values."""
    if not SETTINGS_FILE.exists():
        return
    try:
        saved = json.loads(SETTINGS_FILE.read_text())
    except (json.JSONDecodeError, OSError):
        return
    for field, env_key in ENV_KEYS.items():
        value = saved.get(field)
        if value:
            os.environ[env_key] = value


def _persist(updates: dict) -> None:
    saved = {}
    if SETTINGS_FILE.exists():
        try:
            saved = json.loads(SETTINGS_FILE.read_text())
        except (json.JSONDecodeError, OSError):
            saved = {}
    saved.update(updates)
    SETTINGS_FILE.parent.mkdir(exist_ok=True)
    SETTINGS_FILE.write_text(json.dumps(saved, indent=2))


@router.get("", response_model=SettingsResponse)
async def get_settings():
    return {
        "ai_provider": os.getenv("AI_PROVIDER", "ollama"),
        "ollama_url": os.getenv("OLLAMA_URL", "http://localhost:11434"),
        "ollama_model": os.getenv("OLLAMA_MODEL", "llama3.2"),
        "has_anthropic_key": bool(os.getenv("ANTHROPIC_API_KEY")),
        "has_openai_key": bool(os.getenv("OPENAI_API_KEY")),
    }


@router.put("", response_model=SettingsResponse)
async def update_settings(payload: SettingsUpdate):
    updates: dict[str, str] = {}
    for field, env_key in ENV_KEYS.items():
        value = getattr(payload, field)
        if value is None or value == "":
            continue
        if field == "ai_provider" and value not in VALID_PROVIDERS:
            continue
        os.environ[env_key] = value
        updates[field] = value

    if updates:
        _persist(updates)

    return await get_settings()
