import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey, Text, DECIMAL
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.database import Base


class Report(Base):
    """Final hiring report model"""
    __tablename__ = "reports"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    candidate_id = Column(UUID(as_uuid=True), ForeignKey("candidates.id", ondelete="CASCADE"), nullable=False, index=True)
    evaluation_id = Column(UUID(as_uuid=True), ForeignKey("evaluations.id", ondelete="CASCADE"), nullable=True)

    # Report content
    report_content = Column(Text, nullable=False)  # Markdown format
    final_recommendation = Column(String(50), nullable=True)
    confidence_level = Column(DECIMAL(3, 2), nullable=True)  # 0.00 to 1.00

    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    # Relationships
    candidate = relationship("Candidate", back_populates="reports")
    evaluation = relationship("Evaluation", back_populates="reports")
