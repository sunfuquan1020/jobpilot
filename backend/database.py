import os

from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite+aiosqlite:///./jobpilot.db")

engine = create_async_engine(DATABASE_URL, echo=False)
AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def get_db():
    async with AsyncSessionLocal() as session:
        yield session


async def init_db():
    # Schema is managed by Alembic migrations (see migrations/ and db_migrate.py).
    # run_migrations is synchronous, so run it off the event loop.
    from fastapi.concurrency import run_in_threadpool
    from db_migrate import run_migrations
    await run_in_threadpool(run_migrations)
