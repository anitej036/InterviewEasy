import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, ForeignKey, DECIMAL, Text
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from app.database import Base


class Candidate(Base):
    """Candidate model"""
    __tablename__ = "candidates"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String(255), unique=True, nullable=False, index=True)
    full_name = Column(String(255), nullable=False)
    phone = Column(String(50), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    # Relationships
    profile = relationship("CandidateProfile", back_populates="candidate", uselist=False, cascade="all, delete-orphan")
    resumes = relationship("Resume", back_populates="candidate", cascade="all, delete-orphan")
    interviews = relationship("Interview", back_populates="candidate", cascade="all, delete-orphan")
    evaluations = relationship("Evaluation", back_populates="candidate", cascade="all, delete-orphan")
    reports = relationship("Report", back_populates="candidate", cascade="all, delete-orphan")
    workflow_state = relationship("WorkflowState", back_populates="candidate", uselist=False, cascade="all, delete-orphan")
    agent_logs = relationship("AgentLog", back_populates="candidate", cascade="all, delete-orphan")


class CandidateProfile(Base):
    """Candidate profile with parsed resume data"""
    __tablename__ = "candidate_profiles"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    candidate_id = Column(UUID(as_uuid=True), ForeignKey("candidates.id", ondelete="CASCADE"), unique=True, nullable=False)

    # Parsed data
    skills = Column(JSONB, nullable=True)  # Array of skill strings
    experience_years = Column(DECIMAL(4, 1), nullable=True)
    education = Column(JSONB, nullable=True)  # Array of education objects
    work_history = Column(JSONB, nullable=True)  # Array of work experience objects
    summary = Column(Text, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    # Relationships
    candidate = relationship("Candidate", back_populates="profile")
