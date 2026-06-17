"""Apply Alembic migrations programmatically (used at app startup).

Brings the database schema to ``head``. Transparently handles a legacy database
created by the old ``create_all`` path (tables present, but no ``alembic_version``
table): such a DB is *stamped* to head rather than having the initial migration
re-run, which would fail on already-existing tables.
"""
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect

from database import DATABASE_URL

BACKEND_DIR = Path(__file__).resolve().parent
ALEMBIC_INI = BACKEND_DIR / "alembic.ini"

# A table that exists in the pre-Alembic schema; used to detect legacy databases.
_SENTINEL_TABLE = "users"


def _sync_url(database_url: str | None) -> str:
    if database_url:
        return database_url
    return DATABASE_URL.replace("+aiosqlite", "")


def _config(url: str) -> Config:
    cfg = Config(str(ALEMBIC_INI))
    cfg.set_main_option("script_location", str(BACKEND_DIR / "migrations"))
    cfg.set_main_option("sqlalchemy.url", url)
    return cfg


def run_migrations(database_url: str | None = None) -> None:
    """Upgrade the schema to head, stamping legacy databases instead of recreating."""
    url = _sync_url(database_url)
    cfg = _config(url)

    engine = create_engine(url)
    try:
        existing = set(inspect(engine).get_table_names())
    finally:
        engine.dispose()

    is_legacy = "alembic_version" not in existing and _SENTINEL_TABLE in existing
    if is_legacy:
        command.stamp(cfg, "head")
    else:
        command.upgrade(cfg, "head")
