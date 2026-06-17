"""Integration tests for resume upload: parse-failure handling + cleanup."""
from pathlib import Path

import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy import select
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from sqlalchemy.pool import StaticPool

import routers.resumes as resumes_router
from database import Base, get_db
from main import app
from models.resume import Resume


@pytest_asyncio.fixture
async def client(tmp_path, monkeypatch):
    # Isolate uploads to a temp dir so tests never touch real files.
    monkeypatch.setattr(resumes_router, "UPLOAD_DIR", tmp_path)

    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        poolclass=StaticPool,
        connect_args={"check_same_thread": False},
    )
    Session = async_sessionmaker(engine, expire_on_commit=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async def override_get_db():
        async with Session() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as c:
        c._session = Session
        c._upload_dir = tmp_path
        yield c
    app.dependency_overrides.clear()
    await engine.dispose()


def _upload_files():
    return {"file": ("cv.pdf", b"%PDF-1.4 fake", "application/pdf")}


@pytest.mark.asyncio
async def test_parse_failure_returns_422(client, monkeypatch):
    async def boom(path):
        raise RuntimeError("pdf load failed")

    monkeypatch.setattr(resumes_router, "parse_resume_smart", boom)
    resp = await client.post("/resumes", files=_upload_files())
    assert resp.status_code == 422


@pytest.mark.asyncio
async def test_parse_failure_persists_error_record(client, monkeypatch):
    async def boom(path):
        raise RuntimeError("pdf load failed")

    monkeypatch.setattr(resumes_router, "parse_resume_smart", boom)
    await client.post("/resumes", files=_upload_files())

    async with client._session() as db:
        rows = (await db.execute(select(Resume))).scalars().all()
    assert len(rows) == 1
    assert rows[0].status == "error"


@pytest.mark.asyncio
async def test_parse_failure_cleans_up_saved_file(client, monkeypatch):
    async def boom(path):
        raise RuntimeError("pdf load failed")

    monkeypatch.setattr(resumes_router, "parse_resume_smart", boom)
    await client.post("/resumes", files=_upload_files())

    leftover = list(Path(client._upload_dir).iterdir())
    assert leftover == []


@pytest.mark.asyncio
async def test_successful_upload_marks_ready(client, monkeypatch):
    async def ok(path):
        return {"raw_text": "python sql", "name": "Alice", "skills": ["Python"]}

    monkeypatch.setattr(resumes_router, "parse_resume_smart", ok)
    resp = await client.post("/resumes", files=_upload_files())
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ready"
    assert body["name"] == "Alice"


@pytest.mark.asyncio
async def test_rejects_unsupported_extension(client):
    resp = await client.post("/resumes", files={"file": ("notes.txt", b"hi", "text/plain")})
    assert resp.status_code == 400
