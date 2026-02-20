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
