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

        notif = Notification(
            user_id=emp_id,
            type="ASSIGNMENT_REQUEST",
            title="Interview Assignment Request",
            body="You have been requested to conduct an interview. Please review and respond.",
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

    # Load interview and JD upfront (needed for both ACCEPT and DECLINE)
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

        if interview.scheduled_at:
            interview.google_calendar_link = generate_calendar_link(
                jd_title=jd.title,
                candidate_name=candidate.name,
                scheduled_at=interview.scheduled_at,
                duration_minutes=interview.duration_minutes,
                hr_notes=interview.hr_notes,
                meeting_link=interview.meeting_link,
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

        db.add(Notification(
            user_id=interview.candidate_id,
            type="INTERVIEW_SCHEDULED",
            title="Your interview has been scheduled",
            body=f"An interviewer has been assigned to your upcoming interview for {jd.title}.",
            reference_id=interview.id,
        ))

    else:  # DECLINE
        req.status = AssignmentRequestStatus.DECLINED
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
