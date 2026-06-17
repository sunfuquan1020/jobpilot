import json
import os
from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv
load_dotenv(Path(__file__).parent / ".env")

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import init_db, AsyncSessionLocal
from routers import jobs, resumes, agent, profile, applications, messages, feedback, settings
from routers.settings import load_settings_into_env


@asynccontextmanager
async def lifespan(app: FastAPI):
    load_settings_into_env()
    await init_db()
    await seed_jobs()
    await seed_welcome_message()
    yield


async def seed_welcome_message():
    from models.message import Message
    from models.user import User
    from sqlalchemy import select
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(Message).limit(1))
        if result.scalars().first():
            return
        user_result = await db.execute(select(User).where(User.id == 1))
        if not user_result.scalars().first():
            db.add(User(id=1, email="user@jobpilot.ai", name="Job Seeker"))
            await db.flush()
        db.add(Message(
            user_id=1,
            title="欢迎使用 JobPilot / Welcome to JobPilot",
            body="上传简历开始智能求职之旅；可在设置中切换 AI 模型与界面语言。\nUpload a resume to start your AI-powered job search. Switch AI provider and language in Settings.",
            category="system",
        ))
        await db.commit()


async def seed_jobs():
    from models.job import Job
    from sqlalchemy import select
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(Job).limit(1))
        if result.scalars().first():
            return
        seed_file = Path(__file__).parent / "data" / "jobs_seed.json"
        with open(seed_file) as f:
            jobs_data = json.load(f)
        for jd in jobs_data:
            db.add(Job(**jd))
        await db.commit()


DEFAULT_CORS_ORIGIN = "http://localhost:3000"


def get_cors_origins() -> list[str]:
    """Allowed CORS origins from the CORS_ORIGINS env var (comma-separated)."""
    raw = os.getenv("CORS_ORIGINS", DEFAULT_CORS_ORIGIN)
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


app = FastAPI(title="JobPilot API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(jobs.router)
app.include_router(resumes.router)
app.include_router(agent.router)
app.include_router(profile.router)
app.include_router(applications.router)
app.include_router(messages.router)
app.include_router(feedback.router)
app.include_router(settings.router)


@app.get("/health")
async def health():
    return {"status": "ok", "service": "JobPilot API"}
