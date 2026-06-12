from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase

DATABASE_URL = "sqlite+aiosqlite:///./jobpilot.db"

engine = create_async_engine(DATABASE_URL, echo=False)
AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def get_db():
    async with AsyncSessionLocal() as session:
        yield session


async def init_db():
    from models import user, resume, job, application, message, feedback  # noqa: F401
    from sqlalchemy import text
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        # Lightweight migration: create_all does not add columns to existing tables
        result = await conn.execute(text("PRAGMA table_info(resumes)"))
        columns = {row[1] for row in result}
        if "visualize_cache" not in columns:
            await conn.execute(text("ALTER TABLE resumes ADD COLUMN visualize_cache JSON"))
