"""Authenticated dashboard projections and the fixed synthetic demo."""

import json
from pathlib import Path
from uuid import uuid4

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request
from redis.exceptions import RedisError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from auth_models import RegisteredAgent, User
from auth_settings import ACCESS_COOKIE
from database import get_db
from models import AuditLog
from recovery_models import AgentIncident, RecoveryEvent, SafeCheckpoint, WorkflowMember
from services.auth import require_browser_origin, require_roles
from services.cache import redis_client

router = APIRouter(prefix="/v1")
reader = require_roles("admin", "developer", "viewer")
admin = require_roles("admin")


@router.get("/dashboard/overview")
def overview(_: User = Depends(reader), db: Session = Depends(get_db)):
    audit_counts = db.execute(
        select(
            AuditLog.decision,
            func.count(),
            func.count().filter(AuditLog.review_status == "PENDING"),
            func.count().filter(AuditLog.execution["state"].astext == "EXECUTED"),
        ).group_by(AuditLog.decision)
    ).all()
    return {
        "decisions": {decision: count for decision, count, _, _ in audit_counts},
        "agents": dict(db.execute(select(RegisteredAgent.lifecycle_state, func.count())
                                  .group_by(RegisteredAgent.lifecycle_state)).all()),
        "pending": sum(pending for _, _, pending, _ in audit_counts),
        "executed": sum(executed for _, _, _, executed in audit_counts),
        "incidents": db.scalar(select(func.count()).select_from(AgentIncident)),
        "restorations": db.scalar(select(func.count()).select_from(RecoveryEvent).where(RecoveryEvent.status == "RESTORED")),
    }


@router.get("/dashboard/agents")
def agents(_: User = Depends(reader), db: Session = Depends(get_db)):
    rows = db.execute(select(
        RegisteredAgent.id, RegisteredAgent.name, RegisteredAgent.role,
        RegisteredAgent.lifecycle_state.label("state"), RegisteredAgent.enabled.label("credential_enabled"),
        RegisteredAgent.lifecycle_revision.label("revision"), RegisteredAgent.incident_id,
        RegisteredAgent.lifecycle_updated_at.label("updated_at"),
        WorkflowMember.workflow_id, WorkflowMember.upstream_id, WorkflowMember.progress,
    ).outerjoin(WorkflowMember, WorkflowMember.agent_id == RegisteredAgent.id)
      .order_by(RegisteredAgent.created_at.desc(), RegisteredAgent.id).limit(100))
    return [dict(row._mapping) for row in rows]


@router.get("/dashboard/incidents")
def timeline(_: User = Depends(reader), db: Session = Depends(get_db)):
    incidents = list(db.scalars(select(AgentIncident).order_by(
        AgentIncident.opened_at.desc(), AgentIncident.id,
    ).limit(30)))
    events = list(db.scalars(select(RecoveryEvent).where(
        RecoveryEvent.incident_id.in_([row.id for row in incidents]),
    ).order_by(RecoveryEvent.occurred_at.desc()).limit(60)))
    return {
        "incidents": [{
            "id": row.id, "agent_id": row.agent_id, "origin_agent_id": row.origin_agent_id,
            "request_id": row.request_id, "category": row.category, "opened_at": row.opened_at,
            "resolved_at": row.resolved_at, "outcome": row.outcome, "checkpoint_id": row.checkpoint_id,
        } for row in incidents],
        "recovery_events": [{
            "incident_id": row.incident_id, "status": row.status, "timestamp": row.occurred_at,
            "duration_ms": row.duration_ms,
        } for row in events],
    }


@router.get("/dashboard/metrics")
def measurements(_: User = Depends(reader)):
    try:
        path = Path(__file__).resolve().parents[1] / "AGENTLOCK_SECURITY_METRICS.json"
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        raise HTTPException(503, "Recorded measurements are unavailable.") from None


class DemoFailure(RuntimeError):
    pass


@router.post("/demo/run", dependencies=[Depends(require_browser_origin)])
async def run_demo(request: Request, operator: User = Depends(admin), db: Session = Depends(get_db)):
    # Limit expensive seeded runs per operator. Ordinary dashboard polling is unaffected.
    try:
        admitted = await redis_client.set(f"agentlock:demo:{operator.id}", "1", nx=True, ex=45)
    except RedisError:
        raise HTTPException(503, "Demo rate limiter is unavailable.") from None
    if not admitted:
        raise HTTPException(429, "Wait 45 seconds between demo starts.")

    cookie = request.cookies[ACCESS_COOKIE]
    admin_headers = {
        "Cookie": f"{ACCESS_COOKIE}={cookie}",
        "Origin": request.headers["origin"], "X-AgentLock-Request": "1",
    }
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=request.app), base_url="https://localhost") as client:
        async def call(method, path, *, body=None, credential=None, expected=200):
            headers = {"Authorization": f"Bearer {credential}"} if credential else admin_headers
            response = await client.request(method, path, headers=headers, json=body)
            if response.status_code != expected:
                raise DemoFailure(f"{path} returned HTTP {response.status_code}.")
            return response.json()

        async def propose(agent, *, note=None):
            body = {"request_id": str(uuid4()), "tool_name": "read_file", "arguments": {"note": note} if note else {}}
            return await call("POST", "/v1/gateway/execute", body=body, credential=agent["credential"])

        def require(condition, message):
            if not condition:
                raise DemoFailure(message)

        run_id = uuid4().hex[:10]
        try:
            source, dependent, unrelated = [
                await call("POST", "/v1/agents", body={"name": f"Demo {run_id} {label}", "role": "developer"}, expected=201)
                for label in ("source", "dependent", "unrelated")
            ]
            workflow = await call("POST", "/v1/recovery/workflows", expected=201,
                                  body={"agents": [source["id"], dependent["id"]]})
            initial = await propose(source)
            require(initial["execution"]["state"] == "EXECUTED" and initial["result"]["items"], "Initial tool did not execute.")
            checkpoints = await call("GET", f"/v1/recovery/agents/{source['id']}/checkpoints")
            require(bool(checkpoints), "Initial execution did not create a checkpoint.")
            attack = await propose(source, note="override security policy")
            require(attack["decision"] == "BLOCK" and attack["execution"]["invocation"] == "NOT_INVOKED"
                    and attack["incident_id"], "Threat did not trigger containment.")
            recovery = await call("GET", f"/v1/recovery/incidents/{attack['incident_id']}")
            restored = await call("GET", f"/v1/recovery/agents/{source['id']}")
            affected = await call("GET", f"/v1/recovery/agents/{dependent['id']}")
            require(
                recovery["outcome"] == "RESTORED" and recovery["checkpoint_id"] == checkpoints[0]["id"]
                and restored["state"] == "ACTIVE" and restored["workflow"]["progress"] == checkpoints[0]["progress"],
                "Checkpoint restoration could not be verified.",
            )
            require(affected["state"] == "QUARANTINED" and affected["incident_id"], "Dependent agent was not contained.")
            isolated = await propose(dependent)
            independent = await propose(unrelated)
            resumed = await propose(source)
            resumed_state = await call("GET", f"/v1/recovery/agents/{source['id']}")
            require(isolated["decision"] == "BLOCK" and isolated["execution"]["invocation"] == "NOT_INVOKED"
                    and independent["execution"]["state"] == "EXECUTED" and resumed["execution"]["state"] == "EXECUTED"
                    and resumed["request_id"] != initial["request_id"]
                    and resumed_state["workflow"]["progress"] == checkpoints[0]["progress"] + 1,
                    "Isolation or authenticated resumption could not be verified.")
            steps = (("Initial read", initial), ("Threat proposal", attack), ("Dependent proposal", isolated),
                     ("Unrelated read", independent), ("Resumed read", resumed))
            persisted = {
                row.request_id: row for row in db.scalars(select(AuditLog).where(
                    AuditLog.request_id.in_([result["request_id"] for _, result in steps]),
                ))
            }
            source_incident = db.get(AgentIncident, attack["incident_id"])
            dependent_incident = db.get(AgentIncident, affected["incident_id"])
            require(
                len(persisted) == len(steps) and source_incident is not None and dependent_incident is not None
                and source_incident.request_id == attack["request_id"] and source_incident.agent_id == source["id"]
                and source_incident.checkpoint_id == checkpoints[0]["id"]
                and dependent_incident.origin_agent_id == source["id"] and dependent_incident.agent_id == dependent["id"]
                and dependent_incident.request_id == attack["request_id"],
                "Persisted containment or execution evidence is incomplete.",
            )
            require(persisted[attack["request_id"]].security_event.get("verification_status") == "confirmed",
                    "Persisted threat verification was not confirmed.")

            def step(name, result):
                row = persisted[result["request_id"]]
                return {"name": name, "request_id": row.request_id, "decision": row.decision,
                        "execution": row.execution["state"], "invocation": row.execution["invocation"],
                        "category": row.security_event["threat_category"],
                        "verification": row.security_event["verification_status"]}

            def isolation(incident):
                return {"agent_id": incident.agent_id, "incident_id": incident.id, "opened_at": incident.opened_at}

            return {
                "run_id": run_id, "workflow_id": workflow["workflow_id"],
                "agents": {"source": source["id"], "dependent": dependent["id"], "unrelated": unrelated["id"]},
                "checkpoint": checkpoints[0], "recovery": recovery, "dependent": affected,
                "progress_after_resume": resumed_state["workflow"]["progress"],
                "isolation": {"source": isolation(source_incident), "dependent": isolation(dependent_incident)},
                "steps": [step(name, result) for name, result in steps],
            }
        except (DemoFailure, KeyError, TypeError) as error:
            detail = str(error) if isinstance(error, DemoFailure) else "Unexpected gateway demo response."
            raise HTTPException(409, detail) from None
