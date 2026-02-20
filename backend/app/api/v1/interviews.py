import uuid
from datetime import timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.dependencies import get_current_user, require_role
from app.database import get_db
from app.models.user import User, UserRole
from app.models.interview import Interview, InterviewStatus
from app.models.application import Application, ApplicationStatus
from app.schemas.interview import InterviewCreate, InterviewUpdate, InterviewResponse, EmployeeAvailability

router = APIRouter(prefix="/interviews", tags=["interviews"])


def has_conflict(existing_start, existing_end, proposed_start, proposed_end) -> bool:
    """Returns True if two time intervals overlap (exclusive boundaries)."""
    return proposed_start < existing_end and proposed_end > existing_start


@router.post("", response_model=InterviewResponse, status_code=201)
async def create_interview(
    body: InterviewCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.HR)),
):
    app_result = await db.execute(select(Application).where(Application.id == body.application_id))
    application = app_result.scalar_one_or_none()
    if not application:
        raise HTTPException(status_code=404, detail="Application not found")

    interview = Interview(
        application_id=application.id,
        jd_id=application.jd_id,
        candidate_id=application.candidate_id,
        scheduled_at=body.scheduled_at.replace(tzinfo=None) if body.scheduled_at and body.scheduled_at.tzinfo else body.scheduled_at,
        duration_minutes=body.duration_minutes,
        hr_notes=body.hr_notes,
        meeting_link=body.meeting_link or f"https://meet.jit.si/InterviewEasy-{uuid.uuid4().hex[:10]}",
    )
    db.add(interview)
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
    if current_user.role == UserRole.CANDIDATE:
        query = query.where(Interview.candidate_id == current_user.id)
    elif current_user.role == UserRole.EMPLOYEE:
        query = query.where(Interview.interviewer_id == current_user.id)
    result = await db.execute(query.order_by(Interview.created_at.desc()))
    return [InterviewResponse.model_validate(i) for i in result.scalars().all()]


@router.get("/by-meeting-link", response_model=InterviewResponse)
async def get_interview_by_meeting_link(
    url: str = Query(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Interview).where(Interview.meeting_link == url))
    interview = result.scalar_one_or_none()
    if not interview:
        raise HTTPException(status_code=404, detail="No interview found for this meeting link")
    return InterviewResponse.model_validate(interview)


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
    if current_user.role == UserRole.CANDIDATE and interview.candidate_id != current_user.id:
        raise HTTPException(status_code=403, detail="Forbidden")
    if current_user.role == UserRole.EMPLOYEE and interview.interviewer_id != current_user.id:
        # Also allow if they have an assignment request for this interview (to view the package)
        from app.models.assignment_request import InterviewAssignmentRequest
        req_result = await db.execute(
            select(InterviewAssignmentRequest).where(
                InterviewAssignmentRequest.interview_id == interview_id,
                InterviewAssignmentRequest.employee_id == current_user.id,
            )
        )
        if not req_result.scalar_one_or_none():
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
        if field == 'scheduled_at' and value and hasattr(value, 'tzinfo') and value.tzinfo:
            value = value.replace(tzinfo=None)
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
    interview_result = await db.execute(select(Interview).where(Interview.id == interview_id))
    interview = interview_result.scalar_one_or_none()
    if not interview:
        raise HTTPException(status_code=404, detail="Interview not found")
    if not interview.scheduled_at:
        raise HTTPException(status_code=400, detail="Interview has no scheduled time")

    proposed_start = interview.scheduled_at
    proposed_end = proposed_start + timedelta(minutes=interview.duration_minutes)

    employees_result = await db.execute(select(User).where(User.role == UserRole.EMPLOYEE))
    employees = employees_result.scalars().all()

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
