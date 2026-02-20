import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID, JSONB

from app.database import Base


class InterviewAnalysis(Base):
    __tablename__ = "interview_analysis"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    interview_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("interviews.id"), nullable=False, unique=True)
    criteria_tracker: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    candidate_strengths: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    candidate_weaknesses: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    answer_evaluations: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    overall_review: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    interview = relationship("Interview", backref="analysis")
