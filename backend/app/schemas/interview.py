import uuid
from datetime import datetime
from pydantic import BaseModel
from app.models.interview import InterviewStatus


class InterviewCreate(BaseModel):
    application_id: uuid.UUID
    scheduled_at: datetime
    duration_minutes: int = 60
    hr_notes: str | None = None
    meeting_link: str | None = None


class InterviewUpdate(BaseModel):
    scheduled_at: datetime | None = None
    duration_minutes: int | None = None
    hr_notes: str | None = None
    meeting_link: str | None = None
    status: InterviewStatus | None = None


class EmployeeAvailability(BaseModel):
    id: uuid.UUID
    name: str
    email: str
    is_available: bool


class InterviewResponse(BaseModel):
    id: uuid.UUID
    application_id: uuid.UUID
    jd_id: uuid.UUID
    candidate_id: uuid.UUID
    interviewer_id: uuid.UUID | None
    scheduled_at: datetime | None
    duration_minutes: int
    status: InterviewStatus
    hr_notes: str | None
    meeting_link: str | None
    google_calendar_link: str | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
