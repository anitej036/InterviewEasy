import uuid
from datetime import datetime
from pydantic import BaseModel


class CriteriaEntry(BaseModel):
    criteria_name: str
    status: str
    evidence: str
    score: int


class ProfileEntry(BaseModel):
    insight: str
    source: str
    detail: str


class AnswerEvaluation(BaseModel):
    question: str
    answer_summary: str
    accuracy: str
    reasoning: str


class AnalysisUpdate(BaseModel):
    criteria_tracker: list[CriteriaEntry]
    strengths: list[ProfileEntry]
    weaknesses: list[ProfileEntry]
    answer_evaluations: list[AnswerEvaluation]


class AIReviewScore(BaseModel):
    criteria_name: str
    score: int
    comment: str


class AIReview(BaseModel):
    scores: list[AIReviewScore]
    recommendation: str
    summary: str


class AnalysisResponse(BaseModel):
    id: uuid.UUID
    interview_id: uuid.UUID
    criteria_tracker: list[dict]
    candidate_strengths: list[dict]
    candidate_weaknesses: list[dict]
    answer_evaluations: list[dict]
    overall_review: dict | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
