import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey, Integer, Text, Enum as SQLEnum
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
import enum
from app.database import Base


class WorkflowStage(str, enum.Enum):
    """Workflow stage enum"""
    NEW = "NEW"
    RESUME_PARSED = "RESUME_PARSED"
    INTERVIEW_SCHEDULED = "INTERVIEW_SCHEDULED"
    INTERVIEW_COMPLETED = "INTERVIEW_COMPLETED"
    EVALUATION_DONE = "EVALUATION_DONE"
    REPORT_GENERATED = "REPORT_GENERATED"
    FAILED = "FAILED"


class AgentType(str, enum.Enum):
    """Agent type enum"""
    RESUME = "resume"
    SCHEDULER = "scheduler"
    EVALUATION = "evaluation"
    REPORT = "report"


class WorkflowState(Base):
    """Workflow state tracking model"""
    __tablename__ = "workflow_states"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    candidate_id = Column(UUID(as_uuid=True), ForeignKey("candidates.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)

    # State tracking
    current_stage = Column(SQLEnum(WorkflowStage), default=WorkflowStage.NEW, nullable=False)
    previous_stage = Column(SQLEnum(WorkflowStage), nullable=True)
    stage_data = Column(JSONB, nullable=True)  # Additional stage-specific data

    # Error handling
    retry_count = Column(Integer, default=0, nullable=False)
    error_message = Column(Text, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    # Relationships
    candidate = relationship("Candidate", back_populates="workflow_state")


class AgentLog(Base):
    """Agent execution log model"""
    __tablename__ = "agent_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    candidate_id = Column(UUID(as_uuid=True), ForeignKey("candidates.id", ondelete="CASCADE"), nullable=False, index=True)
    agent_type = Column(SQLEnum(AgentType), nullable=False)

    # Execution data
    input_data = Column(JSONB, nullable=True)
    output_data = Column(JSONB, nullable=True)
    status = Column(String(50), nullable=False)  # success, error, retry
    execution_time_ms = Column(Integer, nullable=True)
    error_message = Column(Text, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    # Relationships
    candidate = relationship("Candidate", back_populates="agent_logs")
