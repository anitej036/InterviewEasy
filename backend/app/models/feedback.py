import uuid
from datetime import datetime
import enum

from sqlalchemy import DateTime, Enum as SAEnum, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID, JSONB

from app.database import Base


class Recommendation(str, enum.Enum):
    HIRE = "HIRE"
    REJECT = "REJECT"
    MAYBE = "MAYBE"


class Feedback(Base):
    __tablename__ = "feedback"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    interview_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("interviews.id"), nullable=False, unique=True)
    interviewer_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    scores: Mapped[list] = mapped_column(JSONB, nullable=False)
    overall_recommendation: Mapped[Recommendation] = mapped_column(SAEnum(Recommendation), nullable=False)
    submitted_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    interview = relationship("Interview", back_populates="feedback")
    interviewer = relationship("User", back_populates="feedbacks")
