from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List, Any
from datetime import datetime
from uuid import UUID
from decimal import Decimal


class CandidateCreate(BaseModel):
    """Schema for creating a candidate"""
    email: EmailStr
    full_name: str = Field(..., min_length=1, max_length=255)
    phone: Optional[str] = Field(None, max_length=50)


class CandidateProfileResponse(BaseModel):
    """Schema for candidate profile response"""
    id: UUID
    candidate_id: UUID
    skills: Optional[List[str]] = None
    experience_years: Optional[Decimal] = None
    education: Optional[List[Any]] = None
    work_history: Optional[List[Any]] = None
    summary: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class CandidateResponse(BaseModel):
    """Schema for candidate response"""
    id: UUID
    email: str
    full_name: str
    phone: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    profile: Optional[CandidateProfileResponse] = None

    class Config:
        from_attributes = True


class CandidateListResponse(BaseModel):
    """Schema for candidate list response"""
    candidates: List[CandidateResponse]
    total: int
