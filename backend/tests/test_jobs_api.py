"""Integration tests for the jobs list endpoint (pagination + match scoring)."""
import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from sqlalchemy.pool import StaticPool

from database import Base, get_db
from main import app
from models.job import Job
from models.user import User
from models.resume import Resume


@pytest_asyncio.fixture
async def client():
    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        poolclass=StaticPool,
        connect_args={"check_same_thread": False},
    )
    Session = async_sessionmaker(engine, expire_on_commit=False)

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with Session() as db:
        db.add(User(id=1, email="user@jobpilot.ai", name="Tester"))
        for i in range(25):
            db.add(Job(
                title=f"Python Engineer {i}",
                company=f"Co {i}",
                location="Remote",
                description="python backend api fastapi sql",
                skills=["Python", "SQL"],
                source="internal",
            ))
        # One clearly off-topic job to validate match ordering
        db.add(Job(
            title="Forklift Operator",
            company="Warehouse Inc",
            location="Onsite",
            description="warehouse logistics forklift driving",
            skills=["Forklift"],
            source="internal",
        ))
        await db.commit()

    async def override_get_db():
        async with Session() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as c:
        c._session = Session  # expose for tests that need to seed a resume
        yield c
    app.dependency_overrides.clear()
    await engine.dispose()


async def _add_ready_resume(session_factory):
    async with session_factory() as db:
        db.add(Resume(
            user_id=1,
            filename="r.pdf",
            status="ready",
            skills=["Python", "SQL"],
            raw_text="python backend engineer fastapi sql api developer",
        ))
        await db.commit()


@pytest.mark.asyncio
async def test_pagination_returns_page_size_and_total(client):
    resp = await client.get("/jobs", params={"page": 1, "page_size": 20})
    assert resp.status_code == 200
    body = resp.json()
    assert body["total"] == 26
    assert len(body["jobs"]) == 20
    assert body["page"] == 1


@pytest.mark.asyncio
async def test_second_page_returns_remainder(client):
    resp = await client.get("/jobs", params={"page": 2, "page_size": 20})
    body = resp.json()
    assert len(body["jobs"]) == 6


@pytest.mark.asyncio
async def test_match_score_null_without_resume(client):
    resp = await client.get("/jobs", params={"page": 1, "page_size": 5})
    body = resp.json()
    assert all(j["match_score"] is None for j in body["jobs"])


@pytest.mark.asyncio
async def test_relevant_job_ranked_first_with_resume(client):
    await _add_ready_resume(client._session)
    resp = await client.get("/jobs", params={"page": 1, "page_size": 26})
    body = resp.json()
    assert body["jobs"][0]["match_score"] is not None
    # The forklift job must not outrank the python jobs.
    assert body["jobs"][0]["title"].startswith("Python Engineer")
    assert body["jobs"][-1]["title"] == "Forklift Operator"


@pytest.mark.asyncio
async def test_keyword_filter(client):
    resp = await client.get("/jobs", params={"keyword": "Forklift"})
    body = resp.json()
    assert body["total"] == 1
    assert body["jobs"][0]["title"] == "Forklift Operator"
