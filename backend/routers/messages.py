from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update

from database import get_db
from models.message import Message

router = APIRouter(prefix="/messages", tags=["messages"])

DEFAULT_USER_ID = 1


class MessageResponse(BaseModel):
    id: int
    title: str
    body: str
    category: str
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}


@router.get("", response_model=list[MessageResponse])
async def list_messages(db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Message).where(Message.user_id == DEFAULT_USER_ID).order_by(Message.created_at.desc())
    )
    return result.scalars().all()


@router.patch("/{message_id}/read", response_model=MessageResponse)
async def mark_read(message_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Message).where(Message.id == message_id, Message.user_id == DEFAULT_USER_ID)
    )
    message = result.scalars().first()
    if not message:
        raise HTTPException(status_code=404, detail="Message not found")
    message.is_read = True
    await db.commit()
    await db.refresh(message)
    return message


@router.post("/read-all")
async def mark_all_read(db: AsyncSession = Depends(get_db)):
    await db.execute(
        update(Message).where(Message.user_id == DEFAULT_USER_ID, Message.is_read == False).values(is_read=True)  # noqa: E712
    )
    await db.commit()
    return {"status": "ok"}
