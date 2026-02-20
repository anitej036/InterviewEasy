# Phase 6: Integration, Polish & Demo Readiness — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Wire up any remaining loose ends, fix cross-cutting issues, serve static files, add a startup script, and do a full end-to-end walkthrough to confirm the demo is solid.

**Prerequisite:** Phases 1–5 complete. All pages implemented.

---

### Task 1: Serve Uploads as Static Files (Backend)

**Files:**
- Modify: `backend/app/main.py`

**Problem:** The `ResumeViewer` component links to `/uploads/...`. FastAPI needs to serve that directory.

**Step 1: Add StaticFiles mount to main.py**

```python
# Add to imports at top of main.py
import os
from fastapi.staticfiles import StaticFiles
```

```python
# Add after CORS middleware setup, before router includes:
uploads_dir = os.path.abspath(settings.upload_dir)
os.makedirs(uploads_dir, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=uploads_dir), name="uploads")
```

**Step 2: Install starlette (if not already present)**

`StaticFiles` is from starlette which ships with FastAPI — no new install needed.

**Step 3: Verify**

1. Apply as candidate with a PDF
2. Login as HR → open application → click resume link
3. PDF should open in browser tab

**Step 4: Commit**

```bash
git add backend/app/main.py
git commit -m "fix: serve uploads directory as static files"
```

---

### Task 2: Fix Assignment Request Respond Endpoint

**Files:**
- Modify: `backend/app/api/v1/assignment_requests.py`

**Problem:** The `respond_to_request` endpoint had inline imports to avoid circular imports. Clean this up with proper top-level imports.

**Step 1: Replace the full respond endpoint with clean version**

Open `backend/app/api/v1/assignment_requests.py` and ensure ALL imports are at the top:

```python
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.dependencies import get_current_user, require_role
from app.database import get_db
from app.models.user import User, UserRole
from app.models.jd import JobDescription
from app.models.interview import Interview, InterviewStatus
from app.models.assignment_request import InterviewAssignmentRequest, AssignmentRequestStatus
from app.models.notification import Notification
from app.schemas.assignment_request import AssignmentRequestCreate, AssignmentRespondBody, AssignmentRequestResponse
from app.utils.calendar import generate_calendar_link

router = APIRouter(tags=["assignment_requests"])
```

Then rewrite `respond_to_request` without any inline imports:

```python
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

    # Load interview and JD
    interview_result = await db.execute(select(Interview).where(Interview.id == req.interview_id))
    interview = interview_result.scalar_one()
    jd_result = await db.execute(select(JobDescription).where(JobDescription.id == interview.jd_id))
    jd = jd_result.scalar_one()
    candidate_result = await db.execute(select(User).where(User.id == interview.candidate_id))
    candidate = candidate_result.scalar_one()

    req.responded_at = datetime.utcnow()

    if body.action == "ACCEPT":
        req.status = AssignmentRequestStatus.ACCEPTED
        interview.interviewer_id = current_user.id
        interview.status = InterviewStatus.SCHEDULED

        # Generate Google Calendar link
        if interview.scheduled_at:
            interview.google_calendar_link = generate_calendar_link(
                jd_title=jd.title,
                candidate_name=candidate.name,
                scheduled_at=interview.scheduled_at,
                duration_minutes=interview.duration_minutes,
                hr_notes=interview.hr_notes,
            )

        # Auto-decline all other PENDING requests for this interview
        other_result = await db.execute(
            select(InterviewAssignmentRequest).where(
                InterviewAssignmentRequest.interview_id == req.interview_id,
                InterviewAssignmentRequest.id != req.id,
                InterviewAssignmentRequest.status == AssignmentRequestStatus.PENDING,
            )
        )
        for other in other_result.scalars().all():
            other.status = AssignmentRequestStatus.DECLINED
            other.responded_at = datetime.utcnow()

        # Notify candidate
        db.add(Notification(
            user_id=interview.candidate_id,
            type="INTERVIEW_SCHEDULED",
            title="Your interview has been scheduled",
            body=f"An interviewer has been assigned to your upcoming interview for {jd.title}.",
            reference_id=interview.id,
        ))

    else:  # DECLINE
        req.status = AssignmentRequestStatus.DECLINED

        # Notify HR (JD creator)
        db.add(Notification(
            user_id=jd.created_by_id,
            type="REQUEST_DECLINED",
            title="Interviewer declined assignment",
            body=f"{current_user.name} declined the interview assignment for {jd.title}.",
            reference_id=interview.id,
        ))

    await db.commit()
    await db.refresh(req)
    return AssignmentRequestResponse.model_validate(req)
```

**Step 2: Restart server and test accept flow end-to-end**

```bash
uvicorn app.main:app --reload
```

**Step 3: Commit**

```bash
git add backend/app/api/v1/assignment_requests.py
git commit -m "fix: clean up assignment respond endpoint imports"
```

---

### Task 3: Add conftest.py for Tests

**Files:**
- Create: `backend/tests/conftest.py`

**Step 1: Create conftest.py**

```python
import pytest
import asyncio

@pytest.fixture(scope="session")
def event_loop():
    """Use a single event loop for all async tests."""
    loop = asyncio.get_event_loop_policy().new_event_loop()
    yield loop
    loop.close()
```

**Step 2: Run all tests**

```bash
cd backend
source venv/bin/activate
pytest tests/ -v
```

Expected: All tests pass.

**Step 3: Commit**

```bash
git add backend/tests/conftest.py
git commit -m "test: add pytest event loop fixture"
```

---

### Task 4: Startup Scripts

**Files:**
- Create: `start-backend.sh`
- Create: `start-frontend.sh`
- Create: `README.md`

**Step 1: Create start-backend.sh**

```bash
#!/bin/bash
set -e
cd backend
source venv/bin/activate
echo "Running migrations..."
alembic upgrade head
echo "Seeding users..."
python seed.py
echo "Starting server..."
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

```bash
chmod +x start-backend.sh
```

**Step 2: Create start-frontend.sh**

```bash
#!/bin/bash
set -e
cd frontend
npm run dev
```

```bash
chmod +x start-frontend.sh
```

**Step 3: Create README.md**

```markdown
# InterviewEasy

End-to-end hiring platform for hackathon demo.

## Quick Start

### Prerequisites
- Python 3.11+
- Node.js 18+
- PostgreSQL running locally

### Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env: set DATABASE_URL and SECRET_KEY
createdb intervieweasy
./start-backend.sh
```

API docs: http://localhost:8000/docs

### Frontend

```bash
cd frontend
npm install
./start-frontend.sh
```

App: http://localhost:5173

## Demo Accounts

| Role | Email | Password |
|------|-------|----------|
| HR | hr@company.com | password |
| Employee | employee@company.com | password |
| Candidate | candidate@company.com | password |

## Demo Flow

1. **Candidate** logs in → browses jobs → applies with PDF resume
2. **HR** logs in → views application → schedules interview → assigns employee
3. **Employee** logs in → sees notification → opens request → reviews full package → accepts
4. Interview appears in Employee's calendar with Google Calendar link
5. **HR** marks interview as completed
6. **Employee** submits feedback (scored per JD criteria + HIRE/REJECT/MAYBE)
7. **HR** reviews feedback on interview detail page
```

**Step 4: Commit**

```bash
git add start-backend.sh start-frontend.sh README.md
git commit -m "docs: add startup scripts and README with demo flow"
```

---

### Task 5: Full End-to-End Demo Walkthrough

This is a manual verification task. Run through every step.

**Setup:**
```bash
./start-backend.sh     # terminal 1
./start-frontend.sh    # terminal 2
```

**Step 1 — Candidate applies**
- [ ] Login as `candidate@company.com`
- [ ] See open jobs (empty if no JD created yet — HR must do it first)
- [ ] Open a job → read description, requirements, skills
- [ ] Click Apply → upload any PDF → submit
- [ ] See application in "My Applications" with status `APPLIED`

**Step 2 — HR manages pipeline**
- [ ] Login as `hr@company.com`
- [ ] Create a JD if none exists (`/hr/jds/new`) with eval criteria
- [ ] Go to JD detail → see application in table
- [ ] Click application → view resume link → move status to `SCREENING`
- [ ] Click "Schedule Interview" → set date/time → add HR notes → confirm
- [ ] Go to `/hr/interviews` → see new interview with status `PENDING_ASSIGNMENT`
- [ ] Open interview → click "Show availability" → see employee listed as Available
- [ ] Select employee → click "Send Request"

**Step 3 — Employee responds**
- [ ] Login as `employee@company.com`
- [ ] See notification badge on Navbar (count > 0)
- [ ] Go to "Assignment Requests" → see pending request
- [ ] Open request → see: scheduled time, HR notes, JD title + description + skills, eval criteria
- [ ] Click "Accept Assignment"
- [ ] Go to "My Interviews" → see interview with status `SCHEDULED` and Calendar link
- [ ] Click Calendar link → Google Calendar opens in new tab with event pre-filled

**Step 4 — HR completes interview and reads feedback**
- [ ] Login as HR → open interview → click "Mark as Completed"
- [ ] Interview status becomes `COMPLETED`

**Step 5 — Employee submits feedback**
- [ ] Login as Employee → open interview → see "Submit Feedback"
- [ ] See one score input per eval criterion from the JD
- [ ] Fill in scores and comments → select HIRE → submit
- [ ] Page shows submitted feedback (read-only)

**Step 6 — HR reviews outcome**
- [ ] Login as HR → open interview detail → see feedback section
- [ ] See scores per criterion, comments, overall recommendation HIRE
- [ ] Go to application → update status to `OFFERED`

**Step 7 — Candidate sees final status**
- [ ] Login as Candidate → "My Applications" → status shows `OFFERED` with progress timeline

**All steps pass = demo ready.**

**Step 8: Final commit and push**

```bash
git add .
git commit -m "feat: phase 6 complete — demo ready"
git push
```

---

## Phase 6 Complete — Platform Ready

Full end-to-end hiring platform:

| Role | What they can do |
|---|---|
| HR | Create JDs with eval criteria, manage application pipeline, schedule interviews, assign interviewers (with availability filter), view feedback |
| Employee | Receive assignment requests with full context, accept/decline, get Google Calendar link, submit scored feedback per JD criteria |
| Candidate | Browse open jobs, apply with PDF resume, track application status with visual timeline |

**Cross-cutting:**
- JWT auth with role-based guards on all endpoints and routes
- In-app notifications for: assignment requests, interview scheduled (candidate), request declined (HR)
- Notification bell polls every 30 seconds
- Auto-decline of other pending requests when one employee accepts
- Google Calendar link generated from interview data (no OAuth required)
- Static file serving for uploaded resumes

---

## Full Plan Index

| File | Contents |
|---|---|
| `2026-02-18-plan-phase1-backend-foundation.md` | Project setup, 7 models, Alembic migration, JWT auth, seed users |
| `2026-02-18-plan-phase2-backend-api.md` | All 7 resource routers, availability filter, auto-decline, calendar link |
| `2026-02-18-plan-phase3-frontend-foundation.md` | Vite/React/Tailwind, API client, auth context, routing, Login page, shared components |
| `2026-02-18-plan-phase4-frontend-hr.md` | HR JD CRUD, application detail, interview list/detail, AvailabilityFilter, feedback viewer |
| `2026-02-18-plan-phase5-frontend-employee-candidate.md` | Employee request inbox/detail, interview detail + FeedbackForm; Candidate job list/detail/apply, application tracker |
| `2026-02-18-plan-phase6-integration.md` | Static files, endpoint cleanup, startup scripts, full demo walkthrough |
