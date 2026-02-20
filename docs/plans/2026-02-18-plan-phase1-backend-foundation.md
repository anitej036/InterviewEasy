# Phase 1: Backend Foundation — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Stand up a clean FastAPI + PostgreSQL backend with all 7 models, Alembic migration, JWT auth, role-based dependencies, and 3 seeded users.

**Architecture:** Single FastAPI app, async SQLAlchemy 2.0, PostgreSQL. Auth via JWT (python-jose). Passwords hashed with passlib/bcrypt. Role enforcement via FastAPI dependencies injected per route.

**Tech Stack:** Python 3.11+, FastAPI 0.109, SQLAlchemy 2.0, asyncpg, alembic, python-jose, passlib, pydantic-settings, aiofiles, python-multipart

---

## Folder Structure to Create

```
backend/
  app/
    __init__.py
    main.py
    config.py
    database.py
    models/
      __init__.py
      user.py
      jd.py
      application.py
      interview.py
      assignment_request.py
      feedback.py
      notification.py
    schemas/
      __init__.py
      auth.py
      jd.py
      application.py
      interview.py
      assignment_request.py
      feedback.py
      notification.py
    api/
      __init__.py
      v1/
        __init__.py
        auth.py
        jds.py
        applications.py
        interviews.py
        assignment_requests.py
        feedback.py
        notifications.py
    core/
      __init__.py
      security.py
      dependencies.py
    utils/
      __init__.py
      calendar.py
      file_handler.py
  alembic/
    env.py
    script.py.mako
    versions/
  tests/
    __init__.py
    conftest.py
    test_auth.py
    test_availability.py
    test_assignment.py
  requirements.txt
  .env
  .env.example
  alembic.ini
  seed.py
```

---

### Task 1: Project Setup

**Files:**
- Create: `backend/requirements.txt`
- Create: `backend/.env.example`
- Create: `backend/.env`
- Create: `backend/app/__init__.py`
- Create: `backend/app/config.py`
- Create: `backend/app/database.py`
- Create: `backend/app/main.py`

**Step 1: Create requirements.txt**

```
fastapi==0.109.0
uvicorn[standard]==0.27.0
sqlalchemy==2.0.25
alembic==1.13.1
asyncpg==0.29.0
psycopg2-binary==2.9.9
pydantic==2.5.3
pydantic-settings==2.1.0
python-multipart==0.0.6
python-jose[cryptography]==3.3.0
passlib[bcrypt]==1.7.4
aiofiles==23.2.1
email-validator==2.1.0
greenlet==3.0.3
pytest==7.4.4
pytest-asyncio==0.23.3
httpx==0.26.0
```

**Step 2: Create .env.example**

```
DATABASE_URL=postgresql+asyncpg://user:password@localhost:5432/intervieweasy
SECRET_KEY=your-secret-key-min-32-chars
ACCESS_TOKEN_EXPIRE_MINUTES=480
UPLOAD_DIR=./uploads
DEBUG=false
```

**Step 3: Create .env** (local dev values)

```
DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5432/intervieweasy
SECRET_KEY=dev-secret-key-change-in-production-abc123
ACCESS_TOKEN_EXPIRE_MINUTES=480
UPLOAD_DIR=./uploads
DEBUG=true
```

**Step 4: Create app/config.py**

```python
from functools import lru_cache
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str
    secret_key: str
    access_token_expire_minutes: int = 480
    upload_dir: str = "./uploads"
    debug: bool = False
    api_v1_prefix: str = "/api/v1"
    project_name: str = "InterviewEasy"

    class Config:
        env_file = ".env"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
```

**Step 5: Create app/database.py**

```python
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase

from app.config import get_settings

settings = get_settings()

engine = create_async_engine(
    settings.database_url,
    echo=settings.debug,
)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


class Base(DeclarativeBase):
    pass


async def get_db() -> AsyncSession:
    async with AsyncSessionLocal() as session:
        yield session
```

**Step 6: Create app/main.py**

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.api.v1 import auth, jds, applications, interviews, assignment_requests, feedback, notifications

settings = get_settings()

app = FastAPI(
    title=settings.project_name,
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],  # Vite dev server
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix=settings.api_v1_prefix)
app.include_router(jds.router, prefix=settings.api_v1_prefix)
app.include_router(applications.router, prefix=settings.api_v1_prefix)
app.include_router(interviews.router, prefix=settings.api_v1_prefix)
app.include_router(assignment_requests.router, prefix=settings.api_v1_prefix)
app.include_router(feedback.router, prefix=settings.api_v1_prefix)
app.include_router(notifications.router, prefix=settings.api_v1_prefix)


@app.get("/health")
async def health():
    return {"status": "healthy"}
```

**Step 7: Create all empty `__init__.py` files**

```bash
cd backend
touch app/__init__.py app/models/__init__.py app/schemas/__init__.py
touch app/api/__init__.py app/api/v1/__init__.py
touch app/core/__init__.py app/utils/__init__.py
touch tests/__init__.py
mkdir -p uploads
```

**Step 8: Install dependencies**

```bash
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

**Step 9: Commit**

```bash
git add backend/
git commit -m "feat: backend project scaffold and config"
```

---

### Task 2: Database Models

**Files:**
- Create: `backend/app/models/user.py`
- Create: `backend/app/models/jd.py`
- Create: `backend/app/models/application.py`
- Create: `backend/app/models/interview.py`
- Create: `backend/app/models/assignment_request.py`
- Create: `backend/app/models/feedback.py`
- Create: `backend/app/models/notification.py`
- Modify: `backend/app/models/__init__.py`

**Step 1: Create app/models/user.py**

```python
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
```

**Step 2: Create app/models/jd.py**

```python
import uuid
from datetime import datetime
import enum

from sqlalchemy import String, Text, DateTime, Enum as SAEnum, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID, JSONB

from app.database import Base


class JDStatus(str, enum.Enum):
    OPEN = "OPEN"
    CLOSED = "CLOSED"


class JobDescription(Base):
    __tablename__ = "job_descriptions"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    requirements: Mapped[str] = mapped_column(Text, nullable=False)
    skills_required: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    status: Mapped[JDStatus] = mapped_column(SAEnum(JDStatus), nullable=False, default=JDStatus.OPEN)
    evaluation_criteria: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    # e.g. [{"name": "Technical Depth", "description": "...", "max_score": 10}]
    created_by_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    created_by = relationship("User", back_populates="jds_created", foreign_keys=[created_by_id])
    applications = relationship("Application", back_populates="jd", cascade="all, delete-orphan")
    interviews = relationship("Interview", back_populates="jd")
```

**Step 3: Create app/models/application.py**

```python
import uuid
from datetime import datetime
import enum

from sqlalchemy import String, DateTime, Enum as SAEnum, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID

from app.database import Base


class ApplicationStatus(str, enum.Enum):
    APPLIED = "APPLIED"
    SCREENING = "SCREENING"
    INTERVIEW_SCHEDULED = "INTERVIEW_SCHEDULED"
    INTERVIEWED = "INTERVIEWED"
    OFFERED = "OFFERED"
    REJECTED = "REJECTED"


class Application(Base):
    __tablename__ = "applications"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    candidate_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False, index=True)
    jd_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("job_descriptions.id"), nullable=False, index=True)
    resume_file_path: Mapped[str] = mapped_column(String(500), nullable=False)
    status: Mapped[ApplicationStatus] = mapped_column(SAEnum(ApplicationStatus), nullable=False, default=ApplicationStatus.APPLIED)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    candidate = relationship("User", back_populates="applications", foreign_keys=[candidate_id])
    jd = relationship("JobDescription", back_populates="applications")
    interview = relationship("Interview", back_populates="application", uselist=False)
```

**Step 4: Create app/models/interview.py**

```python
import uuid
from datetime import datetime
import enum

from sqlalchemy import String, Text, Integer, DateTime, Enum as SAEnum, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID

from app.database import Base


class InterviewStatus(str, enum.Enum):
    PENDING_ASSIGNMENT = "PENDING_ASSIGNMENT"
    SCHEDULED = "SCHEDULED"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"


class Interview(Base):
    __tablename__ = "interviews"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    application_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("applications.id"), nullable=False, index=True)
    jd_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("job_descriptions.id"), nullable=False)
    candidate_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False, index=True)
    interviewer_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    scheduled_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=60)
    status: Mapped[InterviewStatus] = mapped_column(SAEnum(InterviewStatus), nullable=False, default=InterviewStatus.PENDING_ASSIGNMENT)
    hr_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    google_calendar_link: Mapped[str | None] = mapped_column(String(2000), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    application = relationship("Application", back_populates="interview")
    jd = relationship("JobDescription", back_populates="interviews")
    candidate_user = relationship("User", back_populates="candidate_interviews", foreign_keys=[candidate_id])
    interviewer = relationship("User", back_populates="assigned_interviews", foreign_keys=[interviewer_id])
    assignment_requests = relationship("InterviewAssignmentRequest", back_populates="interview", cascade="all, delete-orphan")
    feedback = relationship("Feedback", back_populates="interview", uselist=False)
```

**Step 5: Create app/models/assignment_request.py**

```python
import uuid
from datetime import datetime
import enum

from sqlalchemy import DateTime, Enum as SAEnum, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID

from app.database import Base


class AssignmentRequestStatus(str, enum.Enum):
    PENDING = "PENDING"
    ACCEPTED = "ACCEPTED"
    DECLINED = "DECLINED"


class InterviewAssignmentRequest(Base):
    __tablename__ = "interview_assignment_requests"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    interview_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("interviews.id"), nullable=False, index=True)
    employee_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False, index=True)
    status: Mapped[AssignmentRequestStatus] = mapped_column(SAEnum(AssignmentRequestStatus), nullable=False, default=AssignmentRequestStatus.PENDING)
    requested_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    responded_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    # Relationships
    interview = relationship("Interview", back_populates="assignment_requests")
    employee = relationship("User", back_populates="assignment_requests")
```

**Step 6: Create app/models/feedback.py**

```python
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
    # e.g. [{"criteria_name": "Technical Depth", "score": 8, "comment": "..."}]
    overall_recommendation: Mapped[Recommendation] = mapped_column(SAEnum(Recommendation), nullable=False)
    submitted_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    # Relationships
    interview = relationship("Interview", back_populates="feedback")
    interviewer = relationship("User", back_populates="feedbacks")
```

**Step 7: Create app/models/notification.py**

```python
import uuid
from datetime import datetime

from sqlalchemy import String, Text, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID

from app.database import Base


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False, index=True)
    type: Mapped[str] = mapped_column(String(100), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    reference_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    # Relationships
    user = relationship("User", back_populates="notifications")
```

**Step 8: Populate app/models/__init__.py**

```python
from app.models.user import User, UserRole
from app.models.jd import JobDescription, JDStatus
from app.models.application import Application, ApplicationStatus
from app.models.interview import Interview, InterviewStatus
from app.models.assignment_request import InterviewAssignmentRequest, AssignmentRequestStatus
from app.models.feedback import Feedback, Recommendation
from app.models.notification import Notification

__all__ = [
    "User", "UserRole",
    "JobDescription", "JDStatus",
    "Application", "ApplicationStatus",
    "Interview", "InterviewStatus",
    "InterviewAssignmentRequest", "AssignmentRequestStatus",
    "Feedback", "Recommendation",
    "Notification",
]
```

**Step 9: Commit**

```bash
git add backend/app/models/
git commit -m "feat: add all 7 SQLAlchemy models"
```

---

### Task 3: Alembic Setup & Initial Migration

**Files:**
- Create: `backend/alembic.ini`
- Create: `backend/alembic/env.py`
- Create: `backend/alembic/script.py.mako`
- Create: `backend/alembic/versions/001_initial_schema.py` (auto-generated)

**Step 1: Initialize Alembic**

```bash
cd backend
source venv/bin/activate
alembic init alembic
```

**Step 2: Replace alembic/env.py with async-compatible version**

```python
import asyncio
from logging.config import fileConfig

from sqlalchemy import pool
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import async_engine_from_config

from alembic import context

from app.config import get_settings
from app.database import Base
import app.models  # noqa: F401 — ensures all models are registered

config = context.config
settings = get_settings()

# Convert async URL to sync for Alembic
sync_url = settings.database_url.replace("postgresql+asyncpg://", "postgresql+psycopg2://")
config.set_main_option("sqlalchemy.url", sync_url)

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def do_run_migrations(connection: Connection) -> None:
    context.configure(connection=connection, target_metadata=target_metadata)
    with context.begin_transaction():
        context.run_migrations()


async def run_async_migrations() -> None:
    connectable = async_engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    async with connectable.connect() as connection:
        await connection.run_sync(do_run_migrations)
    await connectable.dispose()


def run_migrations_online() -> None:
    asyncio.run(run_async_migrations())


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
```

**Step 3: Create the database**

```bash
createdb intervieweasy
```

**Step 4: Auto-generate migration**

```bash
cd backend
source venv/bin/activate
alembic revision --autogenerate -m "initial schema"
```

Expected: A new file created at `alembic/versions/<hash>_initial_schema.py` with all 7 tables.

**Step 5: Review the generated migration**

Open the generated file. Verify it creates these tables:
- `users`, `job_descriptions`, `applications`, `interviews`, `interview_assignment_requests`, `feedback`, `notifications`

All columns, enums, and foreign keys should be present.

**Step 6: Run migration**

```bash
alembic upgrade head
```

Expected output: `Running upgrade  -> <hash>, initial schema`

**Step 7: Verify in psql**

```bash
psql intervieweasy -c "\dt"
```

Expected: 7 tables listed.

**Step 8: Commit**

```bash
git add backend/alembic/
git commit -m "feat: initial database schema via Alembic"
```

---

### Task 4: Security Utilities (JWT + Passwords)

**Files:**
- Create: `backend/app/core/security.py`
- Create: `backend/tests/test_auth.py`

**Step 1: Write failing tests first**

```python
# tests/test_auth.py
import pytest
from app.core.security import hash_password, verify_password, create_access_token, decode_access_token


def test_password_hash_and_verify():
    plain = "mysecretpassword"
    hashed = hash_password(plain)
    assert hashed != plain
    assert verify_password(plain, hashed) is True
    assert verify_password("wrongpassword", hashed) is False


def test_create_and_decode_token():
    payload = {"sub": "user-123", "role": "HR"}
    token = create_access_token(payload)
    assert isinstance(token, str)
    decoded = decode_access_token(token)
    assert decoded["sub"] == "user-123"
    assert decoded["role"] == "HR"


def test_invalid_token_returns_none():
    result = decode_access_token("not.a.valid.token")
    assert result is None
```

**Step 2: Run tests — expect failure**

```bash
cd backend
source venv/bin/activate
pytest tests/test_auth.py -v
```

Expected: `ImportError` — `security.py` doesn't exist yet.

**Step 3: Create app/core/security.py**

```python
from datetime import datetime, timedelta
from typing import Any

from jose import JWTError, jwt
from passlib.context import CryptContext

from app.config import get_settings

settings = get_settings()

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


def create_access_token(data: dict[str, Any]) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=settings.access_token_expire_minutes)
    to_encode["exp"] = expire
    return jwt.encode(to_encode, settings.secret_key, algorithm="HS256")


def decode_access_token(token: str) -> dict[str, Any] | None:
    try:
        return jwt.decode(token, settings.secret_key, algorithms=["HS256"])
    except JWTError:
        return None
```

**Step 4: Run tests — expect pass**

```bash
pytest tests/test_auth.py -v
```

Expected: 3 tests PASSED.

**Step 5: Commit**

```bash
git add app/core/security.py tests/test_auth.py
git commit -m "feat: JWT and password security utilities (TDD)"
```

---

### Task 5: Auth Dependencies (get_current_user, require_role)

**Files:**
- Create: `backend/app/core/dependencies.py`

**Step 1: Create app/core/dependencies.py**

```python
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.security import decode_access_token
from app.database import get_db
from app.models.user import User, UserRole

bearer_scheme = HTTPBearer()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    token = credentials.credentials
    payload = decode_access_token(token)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        )
    user_id = payload.get("sub")
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return user


def require_role(*roles: UserRole):
    async def role_checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Requires role: {[r.value for r in roles]}",
            )
        return current_user
    return role_checker
```

**Step 2: No separate test needed** — this is integration-tested via the auth endpoint tests in Task 6.

**Step 3: Commit**

```bash
git add app/core/dependencies.py
git commit -m "feat: JWT auth dependencies with role enforcement"
```

---

### Task 6: Auth Schemas + Endpoints

**Files:**
- Create: `backend/app/schemas/auth.py`
- Create: `backend/app/api/v1/auth.py`

**Step 1: Create app/schemas/auth.py**

```python
from pydantic import BaseModel, EmailStr
from app.models.user import UserRole


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    role: UserRole

    model_config = {"from_attributes": True}


class LoginResponse(BaseModel):
    token: str
    user: UserResponse
```

**Step 2: Create app/api/v1/auth.py**

```python
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.security import verify_password, create_access_token
from app.core.dependencies import get_current_user
from app.database import get_db
from app.models.user import User
from app.schemas.auth import LoginRequest, LoginResponse, UserResponse

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=LoginResponse)
async def login(body: LoginRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == body.email))
    user = result.scalar_one_or_none()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    token = create_access_token({"sub": str(user.id), "role": user.role.value})
    return LoginResponse(token=token, user=UserResponse.model_validate(user))


@router.get("/me", response_model=UserResponse)
async def me(current_user: User = Depends(get_current_user)):
    return UserResponse.model_validate(current_user)
```

**Step 3: Create stub files for other routers** (so main.py imports don't fail)

Create these files each with just:
```python
from fastapi import APIRouter
router = APIRouter()
```

Files to stub:
- `backend/app/api/v1/jds.py`
- `backend/app/api/v1/applications.py`
- `backend/app/api/v1/interviews.py`
- `backend/app/api/v1/assignment_requests.py`
- `backend/app/api/v1/feedback.py`
- `backend/app/api/v1/notifications.py`

**Step 4: Start server and verify**

```bash
cd backend
source venv/bin/activate
uvicorn app.main:app --reload
```

Visit `http://localhost:8000/docs` — should see the Swagger UI with `/auth/login` and `/auth/me`.

**Step 5: Commit**

```bash
git add app/schemas/auth.py app/api/v1/
git commit -m "feat: auth login and /me endpoints"
```

---

### Task 7: Seed Users

**Files:**
- Create: `backend/seed.py`

**Step 1: Create seed.py**

```python
"""
Run once to create the 3 seed users.
Usage: python seed.py
"""
import asyncio
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import AsyncSessionLocal
from app.models.user import User, UserRole
from app.core.security import hash_password


SEED_USERS = [
    {"email": "hr@company.com",        "name": "Alex HR",       "role": UserRole.HR,        "password": "password"},
    {"email": "employee@company.com",  "name": "Sam Employee",  "role": UserRole.EMPLOYEE,  "password": "password"},
    {"email": "candidate@company.com", "name": "Jordan Candidate", "role": UserRole.CANDIDATE, "password": "password"},
]


async def seed():
    async with AsyncSessionLocal() as db:
        for u in SEED_USERS:
            result = await db.execute(select(User).where(User.email == u["email"]))
            existing = result.scalar_one_or_none()
            if existing:
                print(f"  SKIP {u['email']} — already exists")
                continue
            user = User(
                email=u["email"],
                name=u["name"],
                role=u["role"],
                password_hash=hash_password(u["password"]),
            )
            db.add(user)
            print(f"  CREATE {u['email']} ({u['role'].value})")
        await db.commit()
    print("Seeding complete.")


if __name__ == "__main__":
    asyncio.run(seed())
```

**Step 2: Run seed**

```bash
cd backend
source venv/bin/activate
python seed.py
```

Expected:
```
  CREATE hr@company.com (HR)
  CREATE employee@company.com (EMPLOYEE)
  CREATE candidate@company.com (CANDIDATE)
Seeding complete.
```

**Step 3: Verify login works**

```bash
curl -s -X POST http://localhost:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"hr@company.com","password":"password"}' | python3 -m json.tool
```

Expected: JSON with `token` and `user.role = "HR"`.

**Step 4: Commit**

```bash
git add backend/seed.py
git commit -m "feat: seed script for 3 hardcoded users"
git push
```

---

## Phase 1 Complete

At the end of this phase you have:
- Full project scaffold (`backend/` with all folders)
- 7 SQLAlchemy models with proper relationships
- PostgreSQL schema via Alembic migration
- JWT auth with bcrypt password hashing
- `POST /auth/login` and `GET /auth/me` endpoints
- Role-based dependency (`require_role(...)`) ready for use in Phase 2
- 3 seeded users (HR, Employee, Candidate)
- Stub router files for all Phase 2 endpoints (server starts clean)

**Next:** `2026-02-18-plan-phase2-backend-api.md`
