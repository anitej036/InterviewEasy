import uuid
from datetime import datetime
from pydantic import BaseModel


class TranscriptChunk(BaseModel):
    speaker: str
    text: str
    timestamp: str


class TranscriptResponse(BaseModel):
    id: uuid.UUID
    interview_id: uuid.UUID
    chunks: list[dict]
    full_text: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
