from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.dependencies import get_current_user, require_role
from app.database import get_db
from app.models.user import User, UserRole
from app.models.interview import Interview
from app.models.analysis import InterviewAnalysis
from app.schemas.analysis import AnalysisResponse

router = APIRouter(tags=["analysis"])


@router.get("/interviews/{interview_id}/analysis", response_model=AnalysisResponse)
async def get_analysis(
    interview_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.EMPLOYEE)),
):
    result = await db.execute(select(Interview).where(Interview.id == interview_id))
    interview = result.scalar_one_or_none()
    if not interview:
        raise HTTPException(status_code=404, detail="Interview not found")
    if interview.interviewer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not your interview")

    analysis_result = await db.execute(
        select(InterviewAnalysis).where(InterviewAnalysis.interview_id == interview_id)
    )
    analysis = analysis_result.scalar_one_or_none()
    if not analysis:
        raise HTTPException(status_code=404, detail="No analysis available")

    return AnalysisResponse.model_validate(analysis)


@router.get("/interviews/{interview_id}/ai-review")
async def get_ai_review(
    interview_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.EMPLOYEE)),
):
    result = await db.execute(select(Interview).where(Interview.id == interview_id))
    interview = result.scalar_one_or_none()
    if not interview:
        raise HTTPException(status_code=404, detail="Interview not found")
    if interview.interviewer_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not your interview")

    analysis_result = await db.execute(
        select(InterviewAnalysis).where(InterviewAnalysis.interview_id == interview_id)
    )
    analysis = analysis_result.scalar_one_or_none()
    if not analysis or not analysis.overall_review:
        raise HTTPException(status_code=404, detail="No AI review available")

    return analysis.overall_review
