from datetime import datetime

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from database import get_db
from models.feedback import Feedback
from models.user import User

router = APIRouter(prefix="/feedback", tags=["feedback"])

DEFAULT_USER_ID = 1

VALID_CATEGORIES = {"suggestion", "bug", "other"}


class FeedbackCreate(BaseModel):
    category: str = "suggestion"
    content: str = Field(min_length=1, max_length=5000)


class FeedbackResponse(BaseModel):
    id: int
    category: str
    content: str
    created_at: datetime

    model_config = {"from_attributes": True}


@router.get("", response_model=list[FeedbackResponse])
async def list_feedback(db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Feedback).where(Feedback.user_id == DEFAULT_USER_ID).order_by(Feedback.created_at.desc())
    )
    return result.scalars().all()


@router.post("", response_model=FeedbackResponse)
async def create_feedback(payload: FeedbackCreate, db: AsyncSession = Depends(get_db)):
    # Ensure default user exists so the FK holds even before any resume upload
    user_result = await db.execute(select(User).where(User.id == DEFAULT_USER_ID))
    if not user_result.scalars().first():
        db.add(User(id=DEFAULT_USER_ID, email="user@jobpilot.ai", name="Job Seeker"))
        await db.flush()

    category = payload.category if payload.category in VALID_CATEGORIES else "other"
    feedback = Feedback(user_id=DEFAULT_USER_ID, category=category, content=payload.content)
    db.add(feedback)
    await db.commit()
    await db.refresh(feedback)
    return feedback
