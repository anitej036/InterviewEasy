from pydantic import BaseModel
from typing import Optional, Any
from datetime import datetime
from uuid import UUID
from app.models.workflow import WorkflowStage


class WorkflowStateResponse(BaseModel):
    """Schema for workflow state response"""
    id: UUID
    candidate_id: UUID
    current_stage: WorkflowStage
    previous_stage: Optional[WorkflowStage] = None
    stage_data: Optional[Any] = None
    retry_count: int
    error_message: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class WorkflowAdvance(BaseModel):
    """Schema for manually advancing workflow"""
    force: bool = False


class DashboardStats(BaseModel):
    """Schema for dashboard statistics"""
    total_candidates: int
    active_workflows: int
    completed_today: int
    stage_distribution: dict[str, int]
