from pydantic import BaseModel
from typing import Optional, Any
from datetime import datetime
from uuid import UUID


class ResumeUpload(BaseModel):
    """Schema for resume upload"""
    candidate_id: UUID


class ResumeResponse(BaseModel):
    """Schema for resume response"""
    id: UUID
    candidate_id: UUID
    file_path: str
    file_name: str
    mime_type: str
    parsed_at: Optional[datetime] = None
    parsed_data: Optional[Any] = None
    created_at: datetime

    class Config:
        from_attributes = True
