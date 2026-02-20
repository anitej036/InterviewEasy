from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
from uuid import UUID
from app.models.evaluation import RecommendationType


class EvaluationResponse(BaseModel):
    """Schema for evaluation response"""
    id: UUID
    candidate_id: UUID
    interview_id: Optional[UUID] = None
    technical_score: Optional[int] = Field(None, ge=0, le=100)
    communication_score: Optional[int] = Field(None, ge=0, le=100)
    experience_match_score: Optional[int] = Field(None, ge=0, le=100)
    overall_score: Optional[int] = Field(None, ge=0, le=100)
    strengths: Optional[List[str]] = None
    weaknesses: Optional[List[str]] = None
    recommendation: Optional[RecommendationType] = None
    created_at: datetime

    class Config:
        from_attributes = True
