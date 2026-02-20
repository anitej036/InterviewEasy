import uuid
from datetime import datetime
from pydantic import BaseModel
from app.models.feedback import Recommendation


class ScoreEntry(BaseModel):
    criteria_name: str
    score: int
    comment: str = ""


class FeedbackCreate(BaseModel):
    scores: list[ScoreEntry]
    overall_recommendation: Recommendation
    ai_prefilled: bool = False


class FeedbackResponse(BaseModel):
    id: uuid.UUID
    interview_id: uuid.UUID
    interviewer_id: uuid.UUID
    scores: list[dict]
    overall_recommendation: Recommendation
    ai_prefilled: bool
    submitted_at: datetime

    model_config = {"from_attributes": True}
