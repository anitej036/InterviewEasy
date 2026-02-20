import uuid
from datetime import datetime
from pydantic import BaseModel
from app.models.jd import JDStatus


class EvaluationCriteria(BaseModel):
    name: str
    description: str
    max_score: int


class JDCreate(BaseModel):
    title: str
    description: str
    requirements: str
    skills_required: list[str]
    evaluation_criteria: list[EvaluationCriteria]


class JDUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    requirements: str | None = None
    skills_required: list[str] | None = None
    evaluation_criteria: list[EvaluationCriteria] | None = None
    status: JDStatus | None = None


class JDResponse(BaseModel):
    id: uuid.UUID
    title: str
    description: str
    requirements: str
    skills_required: list[str]
    status: JDStatus
    evaluation_criteria: list[dict]
    created_by_id: uuid.UUID
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
