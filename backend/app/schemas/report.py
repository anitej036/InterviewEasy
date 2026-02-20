from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime
from uuid import UUID
from decimal import Decimal


class ReportResponse(BaseModel):
    """Schema for report response"""
    id: UUID
    candidate_id: UUID
    evaluation_id: Optional[UUID] = None
    report_content: str
    final_recommendation: Optional[str] = None
    confidence_level: Optional[Decimal] = Field(None, ge=0, le=1)
    created_at: datetime

    class Config:
        from_attributes = True
