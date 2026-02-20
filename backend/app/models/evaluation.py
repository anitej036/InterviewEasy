import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey, Integer, Enum as SQLEnum
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
import enum
from app.database import Base


class RecommendationType(str, enum.Enum):
    """Recommendation type enum"""
    HIRE = "hire"
    REJECT = "reject"
    MAYBE = "maybe"


class Evaluation(Base):
    """Evaluation model"""
    __tablename__ = "evaluations"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    candidate_id = Column(UUID(as_uuid=True), ForeignKey("candidates.id", ondelete="CASCADE"), nullable=False, index=True)
    interview_id = Column(UUID(as_uuid=True), ForeignKey("interviews.id", ondelete="CASCADE"), nullable=True)

    # Scores (0-100)
    technical_score = Column(Integer, nullable=True)
    communication_score = Column(Integer, nullable=True)
    experience_match_score = Column(Integer, nullable=True)
    overall_score = Column(Integer, nullable=True)

    # Qualitative analysis
    strengths = Column(JSONB, nullable=True)  # Array of strength strings
    weaknesses = Column(JSONB, nullable=True)  # Array of weakness strings
    recommendation = Column(SQLEnum(RecommendationType), nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    # Relationships
    candidate = relationship("Candidate", back_populates="evaluations")
    interview = relationship("Interview", back_populates="evaluations")
    reports = relationship("Report", back_populates="evaluation", cascade="all, delete-orphan")
