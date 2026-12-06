from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from auth_models import RegisteredAgent, User
from database import get_db
from recovery_models import AgentIncident, RecoveryEvent, SafeCheckpoint, WorkflowMember
from schemas.threat import StrictModel
from services.auth import current_agent, require_browser_origin, require_roles
from services.recovery import RecoveryConflict, enroll, locked_agent, recover, transition_agent

router = APIRouter(prefix="/v1/recovery")
admin = require_roles("admin")


class Enrollment(StrictModel):
    agents: list[UUID] = Field(min_length=1, max_length=8)


class Intervention(StrictModel):
    incident_id: UUID
    expected_revision: int = Field(ge=0, strict=True)
    checkpoint_id: UUID | None = None


def lifecycle(db, agent):
    member = db.get(WorkflowMember, agent.id)
    return {
        "agent_id": agent.id, "state": agent.lifecycle_state, "revision": agent.lifecycle_revision,
        "incident_id": agent.incident_id, "updated_at": agent.lifecycle_updated_at,
        "credential_enabled": agent.enabled,
        "workflow": {
            "id": member.workflow_id, "upstream_id": member.upstream_id,
            "progress": member.progress, "memory": member.memory,
        } if member else None,
    }


@router.get("/self")
def own_status(agent: RegisteredAgent = Depends(current_agent), db: Session = Depends(get_db)):
    return lifecycle(db, agent)


@router.get("/agents/{agent_id}")
def agent_status(agent_id: UUID, _: User = Depends(admin), db: Session = Depends(get_db)):
    agent = db.get(RegisteredAgent, str(agent_id))
    if agent is None:
        raise HTTPException(404, "Agent not found.")
    return lifecycle(db, agent)


@router.post("/workflows", status_code=201, dependencies=[Depends(require_browser_origin)])
def create_workflow(body: Enrollment, _: User = Depends(admin), db: Session = Depends(get_db)):
    agent_ids = [str(agent_id) for agent_id in body.agents]
    if len(set(agent_ids)) != len(agent_ids):
        raise HTTPException(422, "Workflow members must be unique.")
    try:
        return {"workflow_id": enroll(db, agent_ids), "agents": agent_ids}
    except RecoveryConflict as error:
        raise HTTPException(409, str(error)) from None


@router.get("/agents/{agent_id}/checkpoints")
def checkpoint_summaries(agent_id: UUID, _: User = Depends(admin), db: Session = Depends(get_db)):
    rows = db.scalars(select(SafeCheckpoint).where(SafeCheckpoint.agent_id == str(agent_id)).order_by(
        SafeCheckpoint.created_at.desc(), SafeCheckpoint.id.desc(),
    ).limit(20))
    return [{"id": row.id, "workflow_id": row.workflow_id, "progress": row.progress,
             "schema_version": row.schema_version, "lifecycle_revision": row.lifecycle_revision,
             "created_at": row.created_at} for row in rows]


@router.get("/agents/{agent_id}/incidents")
def incidents(agent_id: UUID, _: User = Depends(admin), db: Session = Depends(get_db)):
    rows = db.scalars(select(AgentIncident).where(AgentIncident.agent_id == str(agent_id)).order_by(
        AgentIncident.opened_at.desc(), AgentIncident.id.desc(),
    ).limit(20))
    return [{"id": row.id, "request_id": row.request_id, "origin_agent_id": row.origin_agent_id,
             "category": row.category, "opened_at": row.opened_at, "outcome": row.outcome,
             "resolved_at": row.resolved_at, "attempts": row.attempts} for row in rows]


@router.get("/incidents/{incident_id}")
def recovery_status(incident_id: UUID, _: User = Depends(admin), db: Session = Depends(get_db)):
    incident = db.get(AgentIncident, str(incident_id))
    if incident is None:
        raise HTTPException(404, "Incident not found.")
    events = db.scalars(select(RecoveryEvent).where(RecoveryEvent.incident_id == incident.id)
                        .order_by(RecoveryEvent.occurred_at).limit(10))
    return {"id": incident.id, "agent_id": incident.agent_id, "outcome": incident.outcome,
            "attempts": incident.attempts, "checkpoint_id": incident.checkpoint_id,
            "events": [{"status": event.status, "actor_id": event.actor_id,
                        "timestamp": event.occurred_at, "duration_ms": event.duration_ms} for event in events]}


@router.post("/agents/{agent_id}/restore", dependencies=[Depends(require_browser_origin)])
def intervene(agent_id: UUID, body: Intervention, user: User = Depends(admin), db: Session = Depends(get_db)):
    try:
        outcome = recover(
            db, str(agent_id), str(body.incident_id), actor_id=user.id,
            checkpoint_id=str(body.checkpoint_id) if body.checkpoint_id else None,
            expected_revision=body.expected_revision,
        )
    except RecoveryConflict as error:
        raise HTTPException(409, str(error)) from None
    return {"outcome": outcome}


@router.post("/agents/{agent_id}/disable", dependencies=[Depends(require_browser_origin)])
def disable_agent(agent_id: UUID, _: User = Depends(admin), db: Session = Depends(get_db)):
    agent = locked_agent(db, str(agent_id))
    if agent is None:
        raise HTTPException(404, "Agent not found.")
    try:
        transition_agent(agent, "DISABLED")
    except RecoveryConflict as error:
        raise HTTPException(409, str(error)) from None
    db.commit()
    return lifecycle(db, agent)
