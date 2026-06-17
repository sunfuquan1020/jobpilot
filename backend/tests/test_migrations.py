"""Tests for Alembic-based schema management."""
from sqlalchemy import create_engine, inspect

from database import Base
from db_migrate import run_migrations

EXPECTED_TABLES = {"users", "jobs", "resumes", "applications", "messages", "feedback"}


def _table_names(url: str) -> set[str]:
    engine = create_engine(url)
    try:
        return set(inspect(engine).get_table_names())
    finally:
        engine.dispose()


def test_fresh_db_gets_all_tables_and_version(tmp_path):
    url = f"sqlite:///{tmp_path / 'fresh.db'}"
    run_migrations(url)
    names = _table_names(url)
    assert EXPECTED_TABLES <= names
    assert "alembic_version" in names


def test_resumes_table_has_visualize_cache_column(tmp_path):
    url = f"sqlite:///{tmp_path / 'fresh.db'}"
    run_migrations(url)
    engine = create_engine(url)
    try:
        cols = {c["name"] for c in inspect(engine).get_columns("resumes")}
    finally:
        engine.dispose()
    assert "visualize_cache" in cols


def test_legacy_db_without_version_is_stamped_not_recreated(tmp_path):
    # Simulate a pre-Alembic DB created by create_all: tables exist, no version.
    url = f"sqlite:///{tmp_path / 'legacy.db'}"
    engine = create_engine(url)
    Base.metadata.create_all(engine)
    engine.dispose()
    assert "alembic_version" not in _table_names(url)

    # Must succeed (stamp) rather than fail trying to re-create existing tables.
    run_migrations(url)

    names = _table_names(url)
    assert "alembic_version" in names
    assert EXPECTED_TABLES <= names


def test_run_migrations_is_idempotent(tmp_path):
    url = f"sqlite:///{tmp_path / 'fresh.db'}"
    run_migrations(url)
    run_migrations(url)  # second run is a no-op, must not raise
    assert EXPECTED_TABLES <= _table_names(url)
