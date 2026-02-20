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
