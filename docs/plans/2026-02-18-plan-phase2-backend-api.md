# Phase 2: Backend API — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implement all API endpoints — JDs, Applications, Interviews, Assignment Requests, Feedback, and Notifications — with role guards, business logic (availability filter, auto-decline, calendar link), and all Pydantic schemas.

**Prerequisite:** Phase 1 complete. Server runs, auth works, 3 seed users exist.

**Architecture:** Each router in `app/api/v1/` handles one resource. Business logic stays in the route handlers (no separate service layer — YAGNI for hackathon). Critical logic (availability filtering, auto-decline on accept) has unit tests.

**Tech Stack:** FastAPI, SQLAlchemy 2.0 async, Pydantic v2

---

### Task 1: Shared Utilities

**Files:**
- Create: `backend/app/utils/calendar.py`
- Create: `backend/app/utils/file_handler.py`

**Step 1: Create app/utils/calendar.py**

```python
from datetime import datetime, timedelta
from urllib.parse import urlencode, quote


def generate_calendar_link(
    jd_title: str,
    candidate_name: str,
    scheduled_at: datetime,
    duration_minutes: int,
    hr_notes: str | None = None,
) -> str:
    end_time = scheduled_at + timedelta(minutes=duration_minutes)

    def fmt(dt: datetime) -> str:
        return dt.strftime("%Y%m%dT%H%M%SZ")

    details = hr_notes or "Interview scheduled via InterviewEasy"
    params = {
        "action": "TEMPLATE",
        "text": f"{jd_title} Interview - {candidate_name}",
        "dates": f"{fmt(scheduled_at)}/{fmt(end_time)}",
        "details": details,
        "location": "Online",
    }
    return "https://calendar.google.com/calendar/render?" + urlencode(params)
```

**Step 2: Create app/utils/file_handler.py**

```python
import uuid
import os
from pathlib import Path

import aiofiles
from fastapi import UploadFile, HTTPException

from app.config import get_settings

settings = get_settings()

ALLOWED_MIME_TYPES = {"application/pdf"}
MAX_FILE_SIZE_MB = 10


async def save_resume(file: UploadFile, candidate_id: str) -> str:
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(status_code=400, detail="Only PDF files are allowed")

    upload_dir = Path(settings.upload_dir) / candidate_id
    upload_dir.mkdir(parents=True, exist_ok=True)

    filename = f"{uuid.uuid4()}.pdf"
    file_path = upload_dir / filename

    content = await file.read()
    if len(content) > MAX_FILE_SIZE_MB * 1024 * 1024:
        raise HTTPException(status_code=400, detail=f"File exceeds {MAX_FILE_SIZE_MB}MB limit")

    async with aiofiles.open(file_path, "wb") as f:
        await f.write(content)

    return str(file_path)


def delete_resume(file_path: str) -> None:
    try:
        os.remove(file_path)
    except FileNotFoundError:
        pass
```

**Step 3: Commit**

```bash
git add backend/app/utils/
git commit -m "feat: calendar link generator and file upload utilities"
```

---

### Task 2: JD Schemas + Endpoints

**Files:**
- Create: `backend/app/schemas/jd.py`
- Modify: `backend/app/api/v1/jds.py`

**Step 1: Create app/schemas/jd.py**

```python
import uuid
from datetime import datetime
from pydantic import BaseModel
from app.models.jd import JDStatus


class EvaluationCriteria(BaseModel):
    name: str
    description: str
    max_score: int


class JDCreate(BaseModel):
    title: str
    description: str
    requirements: str
    skills_required: list[str]
    evaluation_criteria: list[EvaluationCriteria]


class JDUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    requirements: str | None = None
    skills_required: list[str] | None = None
    evaluation_criteria: list[EvaluationCriteria] | None = None
    status: JDStatus | None = None


class JDResponse(BaseModel):
    id: uuid.UUID
    title: str
    description: str
    requirements: str
    skills_required: list[str]
    status: JDStatus
    evaluation_criteria: list[dict]
    created_by_id: uuid.UUID
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
```

**Step 2: Replace app/api/v1/jds.py**

```python
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.core.dependencies import get_current_user, require_role
from app.database import get_db
from app.models.user import User, UserRole
from app.models.jd import JobDescription
from app.schemas.jd import JDCreate, JDUpdate, JDResponse

router = APIRouter(prefix="/jds", tags=["jds"])


@router.post("", response_model=JDResponse, status_code=201)
async def create_jd(
    body: JDCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.HR)),
):
    jd = JobDescription(
        title=body.title,
        description=body.description,
        requirements=body.requirements,
        skills_required=body.skills_required,
        evaluation_criteria=[c.model_dump() for c in body.evaluation_criteria],
        created_by_id=current_user.id,
    )
    db.add(jd)
    await db.commit()
    await db.refresh(jd)
    return JDResponse.model_validate(jd)


@router.get("", response_model=list[JDResponse])
async def list_jds(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(JobDescription).order_by(JobDescription.created_at.desc()))
    return [JDResponse.model_validate(jd) for jd in result.scalars().all()]


@router.get("/{jd_id}", response_model=JDResponse)
async def get_jd(
    jd_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(JobDescription).where(JobDescription.id == jd_id))
    jd = result.scalar_one_or_none()
    if not jd:
        raise HTTPException(status_code=404, detail="JD not found")
    return JDResponse.model_validate(jd)


@router.patch("/{jd_id}", response_model=JDResponse)
async def update_jd(
    jd_id: str,
    body: JDUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.HR)),
):
    result = await db.execute(select(JobDescription).where(JobDescription.id == jd_id))
    jd = result.scalar_one_or_none()
    if not jd:
        raise HTTPException(status_code=404, detail="JD not found")
    for field, value in body.model_dump(exclude_none=True).items():
        if field == "evaluation_criteria":
            setattr(jd, field, [c if isinstance(c, dict) else c.model_dump() for c in value])
        else:
            setattr(jd, field, value)
    await db.commit()
    await db.refresh(jd)
    return JDResponse.model_validate(jd)


@router.get("/{jd_id}/applications")
async def get_jd_applications(
    jd_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.HR)),
):
    from app.models.application import Application
    from app.schemas.application import ApplicationResponse
    result = await db.execute(
        select(Application)
        .where(Application.jd_id == jd_id)
        .order_by(Application.created_at.desc())
    )
    return [ApplicationResponse.model_validate(a) for a in result.scalars().all()]
```

**Step 3: Commit**

```bash
git add backend/app/schemas/jd.py backend/app/api/v1/jds.py
git commit -m "feat: JD CRUD endpoints"
```

---

### Task 3: Application Schemas + Endpoints

**Files:**
- Create: `backend/app/schemas/application.py`
- Modify: `backend/app/api/v1/applications.py`

**Step 1: Create app/schemas/application.py**

```python
import uuid
from datetime import datetime
from pydantic import BaseModel
from app.models.application import ApplicationStatus


class ApplicationResponse(BaseModel):
    id: uuid.UUID
    candidate_id: uuid.UUID
    jd_id: uuid.UUID
    resume_file_path: str
    status: ApplicationStatus
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ApplicationStatusUpdate(BaseModel):
    status: ApplicationStatus
```

**Step 2: Replace app/api/v1/applications.py**

```python
import uuid
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.dependencies import get_current_user, require_role
from app.database import get_db
from app.models.user import User, UserRole
from app.models.application import Application
from app.schemas.application import ApplicationResponse, ApplicationStatusUpdate
from app.utils.file_handler import save_resume

router = APIRouter(prefix="/applications", tags=["applications"])


@router.post("", response_model=ApplicationResponse, status_code=201)
async def apply(
    jd_id: str = Form(...),
    resume: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.CANDIDATE)),
):
    # Prevent duplicate application
    existing = await db.execute(
        select(Application).where(
            Application.candidate_id == current_user.id,
            Application.jd_id == jd_id,
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Already applied to this JD")

    file_path = await save_resume(resume, str(current_user.id))
    application = Application(
        candidate_id=current_user.id,
        jd_id=jd_id,
        resume_file_path=file_path,
    )
    db.add(application)
    await db.commit()
    await db.refresh(application)
    return ApplicationResponse.model_validate(application)


@router.get("/mine", response_model=list[ApplicationResponse])
async def my_applications(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.CANDIDATE)),
):
    result = await db.execute(
        select(Application)
        .where(Application.candidate_id == current_user.id)
        .order_by(Application.created_at.desc())
    )
    return [ApplicationResponse.model_validate(a) for a in result.scalars().all()]


@router.get("/{application_id}", response_model=ApplicationResponse)
async def get_application(
    application_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Application).where(Application.id == application_id))
    app = result.scalar_one_or_none()
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")
    # Candidate can only see their own
    if current_user.role == UserRole.CANDIDATE and app.candidate_id != current_user.id:
        raise HTTPException(status_code=403, detail="Forbidden")
    return ApplicationResponse.model_validate(app)


@router.patch("/{application_id}/status", response_model=ApplicationResponse)
async def update_application_status(
    application_id: str,
    body: ApplicationStatusUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.HR)),
):
    result = await db.execute(select(Application).where(Application.id == application_id))
    app = result.scalar_one_or_none()
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")
    app.status = body.status
    await db.commit()
    await db.refresh(app)
    return ApplicationResponse.model_validate(app)
```

**Step 3: Commit**

```bash
git add backend/app/schemas/application.py backend/app/api/v1/applications.py
git commit -m "feat: application endpoints (apply, list, status update)"
```

---

### Task 4: Interview Schemas + Endpoints (with Availability Filter)

**Files:**
- Create: `backend/app/schemas/interview.py`
- Modify: `backend/app/api/v1/interviews.py`
- Create: `backend/tests/test_availability.py`

**Step 1: Write the availability test first**

```python
# tests/test_availability.py
from datetime import datetime, timedelta
from app.api.v1.interviews import has_conflict


def test_no_conflict_different_days():
    existing_start = datetime(2026, 3, 1, 10, 0)
    existing_end = datetime(2026, 3, 1, 11, 0)
    proposed_start = datetime(2026, 3, 2, 10, 0)
    proposed_end = datetime(2026, 3, 2, 11, 0)
    assert has_conflict(existing_start, existing_end, proposed_start, proposed_end) is False


def test_conflict_overlap():
    existing_start = datetime(2026, 3, 1, 10, 0)
    existing_end = datetime(2026, 3, 1, 11, 0)
    proposed_start = datetime(2026, 3, 1, 10, 30)
    proposed_end = datetime(2026, 3, 1, 11, 30)
    assert has_conflict(existing_start, existing_end, proposed_start, proposed_end) is True


def test_conflict_exact_overlap():
    t = datetime(2026, 3, 1, 10, 0)
    end = datetime(2026, 3, 1, 11, 0)
    assert has_conflict(t, end, t, end) is True


def test_adjacent_no_conflict():
    # ends at 11:00, next starts at 11:00 — no conflict (boundary exclusive)
    existing_start = datetime(2026, 3, 1, 10, 0)
    existing_end = datetime(2026, 3, 1, 11, 0)
    proposed_start = datetime(2026, 3, 1, 11, 0)
    proposed_end = datetime(2026, 3, 1, 12, 0)
    assert has_conflict(existing_start, existing_end, proposed_start, proposed_end) is False
```

**Step 2: Run tests — expect failure**

```bash
pytest tests/test_availability.py -v
```

Expected: `ImportError` — `has_conflict` not defined yet.

**Step 3: Create app/schemas/interview.py**

```python
import uuid
from datetime import datetime
from pydantic import BaseModel
from app.models.interview import InterviewStatus


class InterviewCreate(BaseModel):
    application_id: uuid.UUID
    scheduled_at: datetime
    duration_minutes: int = 60
    hr_notes: str | None = None


class InterviewUpdate(BaseModel):
    scheduled_at: datetime | None = None
    duration_minutes: int | None = None
    hr_notes: str | None = None
    status: InterviewStatus | None = None


class EmployeeAvailability(BaseModel):
    id: uuid.UUID
    name: str
    email: str
    is_available: bool


class InterviewResponse(BaseModel):
    id: uuid.UUID
    application_id: uuid.UUID
    jd_id: uuid.UUID
    candidate_id: uuid.UUID
    interviewer_id: uuid.UUID | None
    scheduled_at: datetime | None
    duration_minutes: int
    status: InterviewStatus
    hr_notes: str | None
    google_calendar_link: str | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
```

**Step 4: Replace app/api/v1/interviews.py**

```python
from datetime import timedelta
import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.dependencies import get_current_user, require_role
from app.database import get_db
from app.models.user import User, UserRole
from app.models.interview import Interview, InterviewStatus
from app.models.application import Application, ApplicationStatus
from app.schemas.interview import InterviewCreate, InterviewUpdate, InterviewResponse, EmployeeAvailability

router = APIRouter(prefix="/interviews", tags=["interviews"])


def has_conflict(
    existing_start, existing_end,
    proposed_start, proposed_end,
) -> bool:
    """Returns True if two time intervals overlap (exclusive boundaries)."""
    return proposed_start < existing_end and proposed_end > existing_start


@router.post("", response_model=InterviewResponse, status_code=201)
async def create_interview(
    body: InterviewCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.HR)),
):
    # Verify application exists
    app_result = await db.execute(select(Application).where(Application.id == body.application_id))
    application = app_result.scalar_one_or_none()
    if not application:
        raise HTTPException(status_code=404, detail="Application not found")

    interview = Interview(
        application_id=application.id,
        jd_id=application.jd_id,
        candidate_id=application.candidate_id,
        scheduled_at=body.scheduled_at,
        duration_minutes=body.duration_minutes,
        hr_notes=body.hr_notes,
    )
    db.add(interview)

    # Auto-update application status
    application.status = ApplicationStatus.INTERVIEW_SCHEDULED

    await db.commit()
    await db.refresh(interview)
    return InterviewResponse.model_validate(interview)


@router.get("", response_model=list[InterviewResponse])
async def list_interviews(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(Interview)
    if current_user.role == UserRole.EMPLOYEE:
        query = query.where(Interview.interviewer_id == current_user.id)
    result = await db.execute(query.order_by(Interview.created_at.desc()))
    return [InterviewResponse.model_validate(i) for i in result.scalars().all()]


@router.get("/{interview_id}", response_model=InterviewResponse)
async def get_interview(
    interview_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Interview).where(Interview.id == interview_id))
    interview = result.scalar_one_or_none()
    if not interview:
        raise HTTPException(status_code=404, detail="Interview not found")
    if current_user.role == UserRole.EMPLOYEE and interview.interviewer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Forbidden")
    return InterviewResponse.model_validate(interview)


@router.patch("/{interview_id}", response_model=InterviewResponse)
async def update_interview(
    interview_id: str,
    body: InterviewUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.HR)),
):
    result = await db.execute(select(Interview).where(Interview.id == interview_id))
    interview = result.scalar_one_or_none()
    if not interview:
        raise HTTPException(status_code=404, detail="Interview not found")
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(interview, field, value)
    await db.commit()
    await db.refresh(interview)
    return InterviewResponse.model_validate(interview)


@router.get("/{interview_id}/availability", response_model=list[EmployeeAvailability])
async def get_availability(
    interview_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.HR)),
):
    """Return all employees with availability status for this interview's time slot."""
    interview_result = await db.execute(select(Interview).where(Interview.id == interview_id))
    interview = interview_result.scalar_one_or_none()
    if not interview:
        raise HTTPException(status_code=404, detail="Interview not found")
    if not interview.scheduled_at:
        raise HTTPException(status_code=400, detail="Interview has no scheduled time")

    proposed_start = interview.scheduled_at
    proposed_end = proposed_start + timedelta(minutes=interview.duration_minutes)

    # Get all employees
    employees_result = await db.execute(select(User).where(User.role == UserRole.EMPLOYEE))
    employees = employees_result.scalars().all()

    # Get all SCHEDULED interviews for each employee in a single query
    scheduled_result = await db.execute(
        select(Interview).where(Interview.status == InterviewStatus.SCHEDULED)
    )
    all_scheduled = scheduled_result.scalars().all()

    availability = []
    for emp in employees:
        emp_interviews = [i for i in all_scheduled if i.interviewer_id == emp.id]
        conflict = any(
            has_conflict(
                i.scheduled_at,
                i.scheduled_at + timedelta(minutes=i.duration_minutes),
                proposed_start,
                proposed_end,
            )
            for i in emp_interviews
            if i.scheduled_at
        )
        availability.append(EmployeeAvailability(
            id=emp.id,
            name=emp.name,
            email=emp.email,
            is_available=not conflict,
        ))
    return availability
```

**Step 5: Run availability tests — expect pass**

```bash
pytest tests/test_availability.py -v
```

Expected: 4 tests PASSED.

**Step 6: Commit**

```bash
git add backend/app/schemas/interview.py backend/app/api/v1/interviews.py tests/test_availability.py
git commit -m "feat: interview endpoints with availability filter (TDD)"
```

---

### Task 5: Assignment Request Schemas + Endpoints (with Auto-Decline)

**Files:**
- Create: `backend/app/schemas/assignment_request.py`
- Modify: `backend/app/api/v1/assignment_requests.py`
- Create: `backend/tests/test_assignment.py`

**Step 1: Create app/schemas/assignment_request.py**

```python
import uuid
from datetime import datetime
from pydantic import BaseModel
from app.models.assignment_request import AssignmentRequestStatus


class AssignmentRequestCreate(BaseModel):
    employee_ids: list[uuid.UUID]


class AssignmentRespondBody(BaseModel):
    action: str  # "ACCEPT" or "DECLINE"


class AssignmentRequestResponse(BaseModel):
    id: uuid.UUID
    interview_id: uuid.UUID
    employee_id: uuid.UUID
    status: AssignmentRequestStatus
    requested_at: datetime
    responded_at: datetime | None

    model_config = {"from_attributes": True}
```

**Step 2: Replace app/api/v1/assignment_requests.py**

```python
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update

from app.core.dependencies import get_current_user, require_role
from app.database import get_db
from app.models.user import User, UserRole
from app.models.interview import Interview, InterviewStatus
from app.models.assignment_request import InterviewAssignmentRequest, AssignmentRequestStatus
from app.models.notification import Notification
from app.schemas.assignment_request import AssignmentRequestCreate, AssignmentRespondBody, AssignmentRequestResponse
from app.utils.calendar import generate_calendar_link

router = APIRouter(tags=["assignment_requests"])


@router.post("/interviews/{interview_id}/assign", response_model=list[AssignmentRequestResponse], status_code=201)
async def send_assignment_requests(
    interview_id: str,
    body: AssignmentRequestCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.HR)),
):
    interview_result = await db.execute(select(Interview).where(Interview.id == interview_id))
    interview = interview_result.scalar_one_or_none()
    if not interview:
        raise HTTPException(status_code=404, detail="Interview not found")

    created_requests = []
    for emp_id in body.employee_ids:
        # Skip if request already exists for this employee+interview
        existing = await db.execute(
            select(InterviewAssignmentRequest).where(
                InterviewAssignmentRequest.interview_id == interview_id,
                InterviewAssignmentRequest.employee_id == emp_id,
            )
        )
        if existing.scalar_one_or_none():
            continue

        req = InterviewAssignmentRequest(interview_id=interview_id, employee_id=emp_id)
        db.add(req)

        # Notify the employee
        notif = Notification(
            user_id=emp_id,
            type="ASSIGNMENT_REQUEST",
            title="Interview Assignment Request",
            body=f"You have been requested to conduct an interview. Please review and respond.",
            reference_id=interview.id,
        )
        db.add(notif)
        created_requests.append(req)

    await db.commit()
    for req in created_requests:
        await db.refresh(req)
    return [AssignmentRequestResponse.model_validate(r) for r in created_requests]


@router.get("/assignment-requests/mine", response_model=list[AssignmentRequestResponse])
async def my_requests(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.EMPLOYEE)),
):
    result = await db.execute(
        select(InterviewAssignmentRequest)
        .where(InterviewAssignmentRequest.employee_id == current_user.id)
        .order_by(InterviewAssignmentRequest.requested_at.desc())
    )
    return [AssignmentRequestResponse.model_validate(r) for r in result.scalars().all()]


@router.patch("/assignment-requests/{request_id}/respond", response_model=AssignmentRequestResponse)
async def respond_to_request(
    request_id: str,
    body: AssignmentRespondBody,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.EMPLOYEE)),
):
    if body.action not in ("ACCEPT", "DECLINE"):
        raise HTTPException(status_code=400, detail="action must be ACCEPT or DECLINE")

    req_result = await db.execute(
        select(InterviewAssignmentRequest).where(InterviewAssignmentRequest.id == request_id)
    )
    req = req_result.scalar_one_or_none()
    if not req:
        raise HTTPException(status_code=404, detail="Request not found")
    if req.employee_id != current_user.id:
        raise HTTPException(status_code=403, detail="Forbidden")
    if req.status != AssignmentRequestStatus.PENDING:
        raise HTTPException(status_code=400, detail="Request already responded to")

    req.responded_at = datetime.utcnow()

    if body.action == "ACCEPT":
        req.status = AssignmentRequestStatus.ACCEPTED

        # Update interview
        interview_result = await db.execute(select(Interview).where(Interview.id == req.interview_id))
        interview = interview_result.scalar_one_or_none()
        interview.interviewer_id = current_user.id
        interview.status = InterviewStatus.SCHEDULED

        # Generate Google Calendar link
        if interview.scheduled_at:
            jd_result = await db.execute(
                __import__("sqlalchemy", fromlist=["select"]).select(
                    __import__("app.models.jd", fromlist=["JobDescription"]).JobDescription
                ).where(
                    __import__("app.models.jd", fromlist=["JobDescription"]).JobDescription.id == interview.jd_id
                )
            )
            # Simpler approach — import at top
            from app.models.jd import JobDescription
            from app.models.user import User as UserModel
            jd_q = await db.execute(select(JobDescription).where(JobDescription.id == interview.jd_id))
            jd = jd_q.scalar_one()
            candidate_q = await db.execute(select(UserModel).where(UserModel.id == interview.candidate_id))
            candidate = candidate_q.scalar_one()
            interview.google_calendar_link = generate_calendar_link(
                jd_title=jd.title,
                candidate_name=candidate.name,
                scheduled_at=interview.scheduled_at,
                duration_minutes=interview.duration_minutes,
                hr_notes=interview.hr_notes,
            )

        # Auto-decline all other PENDING requests for this interview
        other_pending = await db.execute(
            select(InterviewAssignmentRequest).where(
                InterviewAssignmentRequest.interview_id == req.interview_id,
                InterviewAssignmentRequest.id != req.id,
                InterviewAssignmentRequest.status == AssignmentRequestStatus.PENDING,
            )
        )
        for other in other_pending.scalars().all():
            other.status = AssignmentRequestStatus.DECLINED
            other.responded_at = datetime.utcnow()

        # Notify candidate
        notif = Notification(
            user_id=interview.candidate_id,
            type="INTERVIEW_SCHEDULED",
            title="Your interview has been scheduled",
            body=f"An interviewer has been assigned to your interview.",
            reference_id=interview.id,
        )
        db.add(notif)

    else:  # DECLINE
        req.status = AssignmentRequestStatus.DECLINED

        # Notify HR (find HR who created the interview's JD)
        from app.models.jd import JobDescription
        jd_q = await db.execute(select(JobDescription).where(JobDescription.id == req.interview.jd_id if hasattr(req, 'interview') else True))
        # Load the interview to get JD
        interview_result = await db.execute(select(Interview).where(Interview.id == req.interview_id))
        interview = interview_result.scalar_one()
        jd_q = await db.execute(select(JobDescription).where(JobDescription.id == interview.jd_id))
        jd = jd_q.scalar_one()
        notif = Notification(
            user_id=jd.created_by_id,
            type="REQUEST_DECLINED",
            title="Interviewer declined assignment",
            body=f"{current_user.name} declined the interview assignment request.",
            reference_id=interview.id,
        )
        db.add(notif)

    await db.commit()
    await db.refresh(req)
    return AssignmentRequestResponse.model_validate(req)
```

**Note:** The respond endpoint above has inline imports to avoid circular import issues. Clean this up by moving all model imports to the top of the file after verifying no circular dependencies.

**Step 3: Clean up the respond endpoint** — replace the messy inline imports with clean top-level imports:

```python
# At top of assignment_requests.py, add:
from app.models.jd import JobDescription
from app.models.user import User as UserModel

# Then in respond_to_request, replace all the inline import blocks with direct usage
# of JobDescription, UserModel, Interview, Notification (already imported)
```

**Step 4: Commit**

```bash
git add backend/app/schemas/assignment_request.py backend/app/api/v1/assignment_requests.py
git commit -m "feat: assignment request endpoints with auto-decline and notifications"
```

---

### Task 6: Feedback Schemas + Endpoints

**Files:**
- Create: `backend/app/schemas/feedback.py`
- Modify: `backend/app/api/v1/feedback.py`

**Step 1: Create app/schemas/feedback.py**

```python
import uuid
from datetime import datetime
from pydantic import BaseModel
from app.models.feedback import Recommendation


class ScoreEntry(BaseModel):
    criteria_name: str
    score: int
    comment: str = ""


class FeedbackCreate(BaseModel):
    scores: list[ScoreEntry]
    overall_recommendation: Recommendation


class FeedbackResponse(BaseModel):
    id: uuid.UUID
    interview_id: uuid.UUID
    interviewer_id: uuid.UUID
    scores: list[dict]
    overall_recommendation: Recommendation
    submitted_at: datetime

    model_config = {"from_attributes": True}
```

**Step 2: Replace app/api/v1/feedback.py**

```python
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.dependencies import get_current_user, require_role
from app.database import get_db
from app.models.user import User, UserRole
from app.models.interview import Interview, InterviewStatus
from app.models.application import Application, ApplicationStatus
from app.models.feedback import Feedback
from app.schemas.feedback import FeedbackCreate, FeedbackResponse

router = APIRouter(tags=["feedback"])


@router.post("/interviews/{interview_id}/feedback", response_model=FeedbackResponse, status_code=201)
async def submit_feedback(
    interview_id: str,
    body: FeedbackCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.EMPLOYEE)),
):
    result = await db.execute(select(Interview).where(Interview.id == interview_id))
    interview = result.scalar_one_or_none()
    if not interview:
        raise HTTPException(status_code=404, detail="Interview not found")
    if interview.interviewer_id != current_user.id:
        raise HTTPException(status_code=403, detail="You are not the assigned interviewer")
    if interview.status != InterviewStatus.COMPLETED:
        raise HTTPException(status_code=400, detail="Interview must be COMPLETED before submitting feedback")

    existing = await db.execute(select(Feedback).where(Feedback.interview_id == interview_id))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Feedback already submitted for this interview")

    feedback = Feedback(
        interview_id=interview_id,
        interviewer_id=current_user.id,
        scores=[s.model_dump() for s in body.scores],
        overall_recommendation=body.overall_recommendation,
    )
    db.add(feedback)

    # Update application status
    app_result = await db.execute(select(Application).where(Application.id == interview.application_id))
    application = app_result.scalar_one_or_none()
    if application:
        application.status = ApplicationStatus.INTERVIEWED

    await db.commit()
    await db.refresh(feedback)
    return FeedbackResponse.model_validate(feedback)


@router.get("/interviews/{interview_id}/feedback", response_model=FeedbackResponse)
async def get_feedback(
    interview_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.HR)),
):
    result = await db.execute(select(Feedback).where(Feedback.interview_id == interview_id))
    feedback = result.scalar_one_or_none()
    if not feedback:
        raise HTTPException(status_code=404, detail="No feedback submitted yet")
    return FeedbackResponse.model_validate(feedback)
```

**Step 3: Commit**

```bash
git add backend/app/schemas/feedback.py backend/app/api/v1/feedback.py
git commit -m "feat: feedback submit and view endpoints"
```

---

### Task 7: Notification Schemas + Endpoints

**Files:**
- Create: `backend/app/schemas/notification.py`
- Modify: `backend/app/api/v1/notifications.py`

**Step 1: Create app/schemas/notification.py**

```python
import uuid
from datetime import datetime
from pydantic import BaseModel


class NotificationResponse(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    type: str
    title: str
    body: str
    is_read: bool
    reference_id: uuid.UUID | None
    created_at: datetime

    model_config = {"from_attributes": True}
```

**Step 2: Replace app/api/v1/notifications.py**

```python
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update

from app.core.dependencies import get_current_user
from app.database import get_db
from app.models.user import User
from app.models.notification import Notification
from app.schemas.notification import NotificationResponse

router = APIRouter(prefix="/notifications", tags=["notifications"])


@router.get("", response_model=list[NotificationResponse])
async def get_notifications(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Notification)
        .where(Notification.user_id == current_user.id)
        .order_by(Notification.is_read.asc(), Notification.created_at.desc())
    )
    return [NotificationResponse.model_validate(n) for n in result.scalars().all()]


@router.patch("/{notification_id}/read", response_model=NotificationResponse)
async def mark_read(
    notification_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Notification).where(Notification.id == notification_id))
    notif = result.scalar_one_or_none()
    if not notif or notif.user_id != current_user.id:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Notification not found")
    notif.is_read = True
    await db.commit()
    await db.refresh(notif)
    return NotificationResponse.model_validate(notif)


@router.patch("/read-all")
async def mark_all_read(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    await db.execute(
        update(Notification)
        .where(Notification.user_id == current_user.id, Notification.is_read == False)
        .values(is_read=True)
    )
    await db.commit()
    return {"message": "All notifications marked as read"}
```

**Step 3: Commit**

```bash
git add backend/app/schemas/notification.py backend/app/api/v1/notifications.py
git commit -m "feat: notification list and mark-read endpoints"
```

---

### Task 8: End-to-End Smoke Test

**Step 1: Start the server**

```bash
cd backend
source venv/bin/activate
uvicorn app.main:app --reload
```

**Step 2: Login as HR**

```bash
TOKEN=$(curl -s -X POST http://localhost:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"hr@company.com","password":"password"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['token'])")
echo $TOKEN
```

**Step 3: Create a JD**

```bash
curl -s -X POST http://localhost:8000/api/v1/jds \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Senior Backend Engineer",
    "description": "We need a great engineer",
    "requirements": "5+ years Python",
    "skills_required": ["Python", "FastAPI", "PostgreSQL"],
    "evaluation_criteria": [
      {"name": "Technical Depth", "description": "System design quality", "max_score": 10},
      {"name": "Communication", "description": "Clarity of explanations", "max_score": 10}
    ]
  }' | python3 -m json.tool
```

Expected: JD object with `id`, `status: "OPEN"`, `evaluation_criteria` array.

**Step 4: Login as Candidate and apply**

```bash
CTOKEN=$(curl -s -X POST http://localhost:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"candidate@company.com","password":"password"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['token'])")

JD_ID=<paste JD id from step 3>

curl -s -X POST http://localhost:8000/api/v1/applications \
  -H "Authorization: Bearer $CTOKEN" \
  -F "jd_id=$JD_ID" \
  -F "resume=@/path/to/any.pdf" | python3 -m json.tool
```

Expected: Application with `status: "APPLIED"`.

**Step 5: HR schedules interview**

```bash
APP_ID=<paste application id>

curl -s -X POST http://localhost:8000/api/v1/interviews \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"application_id\": \"$APP_ID\", \"scheduled_at\": \"2026-03-01T10:00:00\", \"duration_minutes\": 60, \"hr_notes\": \"Focus on system design\"}" | python3 -m json.tool
```

Expected: Interview with `status: "PENDING_ASSIGNMENT"`.

**Step 6: HR checks employee availability**

```bash
INTERVIEW_ID=<paste interview id>
curl -s http://localhost:8000/api/v1/interviews/$INTERVIEW_ID/availability \
  -H "Authorization: Bearer $TOKEN" | python3 -m json.tool
```

Expected: List with the employee, `is_available: true`.

**Step 7: Run all tests**

```bash
pytest tests/ -v
```

Expected: All tests pass.

**Step 8: Commit**

```bash
git add .
git commit -m "feat: phase 2 backend API complete"
git push
```

---

## Phase 2 Complete

At the end of this phase you have:
- All 7 resource endpoints fully implemented
- Availability filtering logic (tested)
- Auto-decline on assignment accept (with notifications)
- Google Calendar link generation on accept
- Feedback submission tied to JD evaluation criteria
- All notifications created at the right points in each flow

**Next:** `2026-02-18-plan-phase3-frontend-foundation.md`
