import uuid
from datetime import datetime
import enum

from sqlalchemy import String, DateTime, Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID

from app.database import Base


class UserRole(str, enum.Enum):
    HR = "HR"
    EMPLOYEE = "EMPLOYEE"
    CANDIDATE = "CANDIDATE"


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(SAEnum(UserRole), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    # Relationships
    jds_created = relationship("JobDescription", back_populates="created_by", foreign_keys="JobDescription.created_by_id")
    applications = relationship("Application", back_populates="candidate", foreign_keys="Application.candidate_id")
    assigned_interviews = relationship("Interview", back_populates="interviewer", foreign_keys="Interview.interviewer_id")
    candidate_interviews = relationship("Interview", back_populates="candidate_user", foreign_keys="Interview.candidate_id")
    assignment_requests = relationship("InterviewAssignmentRequest", back_populates="employee")
    feedbacks = relationship("Feedback", back_populates="interviewer")
    notifications = relationship("Notification", back_populates="user", cascade="all, delete-orphan")
