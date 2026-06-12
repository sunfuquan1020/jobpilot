import json
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, HttpUrl
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from database import get_db
from models.resume import Resume
from models.job import Job
from models.user import User
from schemas.agent import ChatRequest, AnalyzeResumeRequest, AnalyzeResumeResponse
from services.ai_agent import stream_chat, analyze_resume
from services.autofill import generate_autofill

router = APIRouter(prefix="/agent", tags=["agent"])

DEFAULT_USER_ID = 1


class AutofillRequest(BaseModel):
    url: HttpUrl
    resume_id: int | None = None


class AutofillField(BaseModel):
    name: str
    label: str
    value: str


class AutofillResponse(BaseModel):
    fields: list[AutofillField]


@router.post("/autofill", response_model=AutofillResponse)
async def autofill(request: AutofillRequest, db: AsyncSession = Depends(get_db)):
    user_result = await db.execute(select(User).where(User.id == DEFAULT_USER_ID))
    user = user_result.scalars().first()
    profile = {
        "name": user.name if user else None,
        "email": user.email if user else None,
        "phone": getattr(user, "phone", None),
        "location": getattr(user, "location", None),
        "linkedin_url": getattr(user, "linkedin_url", None),
        "target_role": getattr(user, "target_role", None),
        "bio": getattr(user, "bio", None),
    }

    resume_data = None
    if request.resume_id:
        resume_result = await db.execute(select(Resume).where(Resume.id == request.resume_id))
        resume = resume_result.scalars().first()
        if resume:
            resume_data = {
                "name": resume.name,
                "email": resume.email,
                "phone": resume.phone,
                "location": resume.location,
                "summary": resume.summary,
                "skills": resume.skills or [],
                "education": resume.education or [],
                "experience": resume.experience or [],
            }

    try:
        fields = await generate_autofill(str(request.url), profile, resume_data)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))

    return {"fields": fields}


@router.post("/chat")
async def chat(request: ChatRequest, db: AsyncSession = Depends(get_db)):
    context = ""
    if request.resume_id:
        result = await db.execute(select(Resume).where(Resume.id == request.resume_id))
        resume = result.scalars().first()
        if resume:
            context += f"User's resume: {resume.name}, Skills: {', '.join(resume.skills or [])}, Score: {resume.score_overall}/100\n"

    if request.job_id:
        result = await db.execute(select(Job).where(Job.id == request.job_id))
        job = result.scalars().first()
        if job:
            context += f"Target job: {job.title} at {job.company}, Required skills: {', '.join(job.skills or [])}\n"

    messages = [{"role": m.role, "content": m.content} for m in request.messages]

    async def event_stream():
        async for token in stream_chat(messages, context):
            yield f"data: {json.dumps({'token': token})}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")


@router.post("/analyze-resume", response_model=AnalyzeResumeResponse)
async def analyze(request: AnalyzeResumeRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Resume).where(Resume.id == request.resume_id))
    resume = result.scalars().first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")

    job_data = None
    if request.job_id:
        job_result = await db.execute(select(Job).where(Job.id == request.job_id))
        job = job_result.scalars().first()
        if job:
            job_data = {"title": job.title, "company": job.company, "skills": job.skills or []}

    resume_data = {
        "name": resume.name,
        "skills": resume.skills or [],
        "education": resume.education or [],
        "experience": resume.experience or [],
        "score_overall": resume.score_overall,
    }

    result_data = await analyze_resume(resume_data, job_data)
    return result_data
