"""Alembic migration environment for JobPilot.

The target metadata is the app's SQLAlchemy ``Base.metadata``; importing the
models registers every table on it. The database URL is derived from the app's
``DATABASE_URL`` (async aiosqlite -> sync sqlite for migrations) and can be
overridden with the ``ALEMBIC_DATABASE_URL`` env var (used by tests).
"""
import os
from logging.config import fileConfig

from sqlalchemy import engine_from_config, pool

from alembic import context

# Make the backend package importable when alembic runs from the backend dir.
from database import Base, DATABASE_URL
# Import every model module so all tables register on Base.metadata.
from models import user, job, resume, application, message, feedback  # noqa: F401

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def _sync_url() -> str:
    # Priority: programmatic (set_main_option) -> env override -> app default.
    configured = config.get_main_option("sqlalchemy.url")
    if configured:
        return configured
    override = os.getenv("ALEMBIC_DATABASE_URL")
    if override:
        return override
    # Alembic uses a synchronous driver; strip the async dialect suffix.
    return DATABASE_URL.replace("+aiosqlite", "")


def run_migrations_offline() -> None:
    context.configure(
        url=_sync_url(),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        render_as_batch=True,  # SQLite needs batch mode for ALTER operations
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    section = config.get_section(config.config_ini_section) or {}
    section["sqlalchemy.url"] = _sync_url()
    connectable = engine_from_config(
        section,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            render_as_batch=True,
        )
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
