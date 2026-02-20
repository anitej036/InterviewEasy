from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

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
