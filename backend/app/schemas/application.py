import uuid
from datetime import datetime
from pydantic import BaseModel
from app.models.application import ApplicationStatus


class ApplicationResponse(BaseModel):
    id: uuid.UUID
    candidate_id: uuid.UUID
    jd_id: uuid.UUID
    resume_file_path: str
    status: ApplicationStatus
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ApplicationStatusUpdate(BaseModel):
    status: ApplicationStatus
