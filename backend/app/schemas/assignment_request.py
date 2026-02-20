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
