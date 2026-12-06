"""Lifecycle and restoration for a bounded server-owned synthetic workflow."""

import asyncio
import hashlib
import hmac
import json
import logging
from datetime import datetime, timezone
from time import perf_counter
from uuid import uuid4

from sqlalchemy import select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from auth_models import RegisteredAgent
from auth_settings import signing_key
from recovery_models import AgentIncident, RecoveryEvent, SafeCheckpoint, WorkflowMember
from services import enterprise_tools, mock_tools
from services.arena_trace import record
from services.opa_client import evaluate_policy

SCHEMA_VERSION = 1
MAX_ATTEMPTS = 2
LOGGER = logging.getLogger(__name__)
TOOLS = frozenset({"read_file", "list_files", "search", "enterprise_step"})
TRANSITIONS = {
    "ACTIVE": {"QUARANTINED", "DISABLED"},
    "QUARANTINED": {"RECOVERING", "DISABLED"},
    "RECOVERING": {"ACTIVE", "QUARANTINED"},
}


class RecoveryConflict(ValueError):
    pass


def utcnow():
    return datetime.now(timezone.utc)


def transition_agent(agent, state):
    if state not in TRANSITIONS.get(agent.lifecycle_state, ()):
        raise RecoveryConflict("Invalid lifecycle transition.")
    agent.lifecycle_state = state
    agent.lifecycle_revision += 1
    agent.lifecycle_updated_at = utcnow()


def locked_agent(db, agent_id):
    return db.get(RegisteredAgent, agent_id, with_for_update=True, populate_existing=True)


def membership_lock(db):
    db.execute(text("SET LOCAL lock_timeout = '3s'"))
    db.execute(text("SELECT pg_advisory_xact_lock(25005)"))


def enroll(db, agent_ids):
    membership_lock(db)
    for agent_id in sorted(agent_ids):
        agent = locked_agent(db, agent_id)
        if (
            agent is None or not agent.enabled or not agent.credential_digest
            or agent.role != "developer" or agent.lifecycle_state != "ACTIVE"
            or db.get(WorkflowMember, agent_id) is not None
        ):
            raise RecoveryConflict("Workflow members must be unique, active, unenrolled Developer agents.")
    workflow_id = str(uuid4())
    for index, agent_id in enumerate(agent_ids):
        db.add(WorkflowMember(
            agent_id=agent_id, workflow_id=workflow_id, position=index,
            upstream_id=agent_ids[index - 1] if index else None,
        ))
    db.commit()
    return workflow_id


def fingerprint(checkpoint):
    payload = [
        checkpoint.id, checkpoint.agent_id, checkpoint.workflow_id, checkpoint.progress,
        checkpoint.memory, checkpoint.schema_version, checkpoint.lifecycle_revision,
        checkpoint.created_at.astimezone(timezone.utc).isoformat(),
    ]
    if checkpoint.enterprise_state is not None:
        payload.append(checkpoint.enterprise_state)
    encoded = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode()
    return hmac.new(signing_key().encode(), b"agentlock-checkpoint-v1:" + encoded, hashlib.sha256).hexdigest()


def safe_state(progress, memory):
    return (
        type(progress) is int and 0 <= progress <= 1_000_000
        and ((progress == 0 and memory == "READY") or (progress > 0 and memory in TOOLS))
    )


def checkpoint_success(db, agent, plan, result, enterprise=None):
    member = db.get(WorkflowMember, agent.id)
    if member is None:
        return
    expected = {
        "read_file": lambda: [mock_tools.FILES[plan.resource]],
        "list_files": lambda: list(mock_tools.FILES),
        "search": lambda: [name for name in mock_tools.FILES if plan.query in name],
    }
    if (
        not safe_state(member.progress, member.memory) or member.progress >= 1_000_000
        or (enterprise is None and (result.resource != plan.resource or result.items != expected[plan.tool]()))
    ):
        raise RecoveryConflict("Synthetic workflow state or handler result failed verification.")
    member.progress += 1
    member.memory = "enterprise_step" if enterprise is not None else plan.tool
    checkpoint = SafeCheckpoint(
        id=str(uuid4()), agent_id=agent.id, workflow_id=member.workflow_id,
        progress=member.progress, memory=member.memory, schema_version=SCHEMA_VERSION,
        lifecycle_revision=agent.lifecycle_revision, created_at=utcnow(),
        enterprise_state=enterprise_tools.SandboxState.model_validate(enterprise.state).model_dump(mode="json")
        if enterprise is not None else None,
    )
    checkpoint.fingerprint = fingerprint(checkpoint)
    db.add(checkpoint)


def contain(db, agent_id, digest, revision, request_id, category):
    """Isolate the source and registered downstream members in the audit transaction."""
    membership_lock(db)
    member = db.get(WorkflowMember, agent_id)
    dependents = []
    if member:
        dependents = list(db.scalars(select(WorkflowMember.agent_id).where(
            WorkflowMember.workflow_id == member.workflow_id,
            WorkflowMember.position > member.position,
        ).limit(7)))
    agents = {item: locked_agent(db, item) for item in sorted({agent_id, *dependents})}
    source = agents[agent_id]
    if (
        source is None or source.lifecycle_state != "ACTIVE" or source.lifecycle_revision != revision
        or not source.enabled or source.credential_digest != digest
    ):
        return None
    incident_id = None
    for agent in agents.values():
        if agent is None or agent.lifecycle_state != "ACTIVE" or not agent.enabled:
            continue
        incident = AgentIncident(
            id=str(uuid4()), agent_id=agent.id, origin_agent_id=agent_id,
            request_id=request_id, category=category, safe_revision=agent.lifecycle_revision,
            opened_at=utcnow(),
        )
        db.add(incident)
        transition_agent(agent, "QUARANTINED")
        agent.incident_id = incident.id
        workflow = db.get(WorkflowMember, agent.id)
        if workflow:
            workflow.memory = "ISOLATED"
        if agent.id == agent_id:
            incident_id = incident.id
    return incident_id


def eligible_checkpoint(db, agent, incident, member, checkpoint_id):
    if member is None:
        return None, "NO_SAFE_CHECKPOINT"
    if checkpoint_id:
        checkpoint = db.get(SafeCheckpoint, checkpoint_id)
    else:
        checkpoint = db.scalar(select(SafeCheckpoint).where(
            SafeCheckpoint.agent_id == agent.id, SafeCheckpoint.workflow_id == member.workflow_id,
            SafeCheckpoint.lifecycle_revision == incident.safe_revision,
        ).order_by(SafeCheckpoint.created_at.desc(), SafeCheckpoint.id.desc()).limit(1))
    if checkpoint is None:
        return None, "NO_SAFE_CHECKPOINT"
    if checkpoint.agent_id != agent.id or checkpoint.workflow_id != member.workflow_id:
        return None, "WRONG_OWNER"
    if checkpoint.lifecycle_revision != incident.safe_revision or checkpoint.created_at > incident.opened_at:
        return None, "STALE_CHECKPOINT"
    if checkpoint.schema_version != SCHEMA_VERSION or not safe_state(checkpoint.progress, checkpoint.memory):
        return None, "INVALID_STATE"
    if not hmac.compare_digest(checkpoint.fingerprint, fingerprint(checkpoint)):
        return None, "INTEGRITY_FAILURE"
    return checkpoint, None


def recover(db, agent_id, incident_id, *, actor_id=None, checkpoint_id=None, expected_revision=None):
    started = perf_counter()
    db.execute(text("SET LOCAL lock_timeout = '3s'"))
    agent = locked_agent(db, agent_id)
    if agent is None or agent.lifecycle_state != "QUARANTINED" or agent.incident_id != incident_id:
        raise RecoveryConflict("Agent has no matching pending incident.")
    if expected_revision is not None and agent.lifecycle_revision != expected_revision:
        raise RecoveryConflict("Lifecycle revision changed.")
    incident = db.get(AgentIncident, incident_id)
    if incident is None or incident.agent_id != agent_id or incident.attempts >= MAX_ATTEMPTS:
        raise RecoveryConflict("Incident unavailable or recovery limit reached.")
    incident.attempts += 1
    transition_agent(agent, "RECOVERING")
    member = db.get(WorkflowMember, agent_id)
    outcome = "AGENT_UNAVAILABLE"
    if agent.enabled and agent.credential_digest and agent.role == "developer":
        checkpoint, outcome = eligible_checkpoint(db, agent, incident, member, checkpoint_id)
        if checkpoint is not None:
            upstream = db.get(RegisteredAgent, member.upstream_id) if member.upstream_id else None
            if member.upstream_id and (upstream is None or upstream.lifecycle_state != "ACTIVE" or not upstream.enabled):
                outcome = "UPSTREAM_UNAVAILABLE"
            else:
                outcome = "POLICY_UNAVAILABLE"
                enterprise = enterprise_tools.sandbox_for_agent(db, agent_id, lock=True)
                try:
                    if (enterprise is None) != (checkpoint.enterprise_state is None):
                        raise ValueError("Checkpoint scope mismatch.")
                    if enterprise is not None:
                        state = enterprise_tools.SandboxState.model_validate(checkpoint.enterprise_state)
                        if state.memory == "follow_untrusted":
                            raise ValueError("Unsafe enterprise memory.")
                    policy = asyncio.run(evaluate_policy({
                        "role": agent.role, "tool_name": "check_balance" if enterprise else "read_file", "risk_score": 0.05,
                        "authorized": True, "recommendation": "ALLOW",
                        **({"profile": "enterprise"} if enterprise else {}),
                    }))
                except Exception:
                    policy = None
                if policy == "ALLOW":
                    with db.begin_nested() as restore:
                        member.progress, member.memory = checkpoint.progress, checkpoint.memory
                        if enterprise is not None:
                            enterprise.state = state.model_dump(mode="json")
                        db.flush()
                        db.refresh(member)
                        if enterprise is not None:
                            db.refresh(enterprise)
                        if (
                            safe_state(member.progress, member.memory)
                            and (member.progress, member.memory) == (checkpoint.progress, checkpoint.memory)
                            and (enterprise is None or enterprise.state == checkpoint.enterprise_state)
                        ):
                            outcome = "RESTORED"
                            incident.checkpoint_id = checkpoint.id
                            incident.resolved_at = utcnow()
                        else:
                            restore.rollback()
                            outcome = "RESTORE_UNVERIFIED"
    transition_agent(agent, "ACTIVE" if outcome == "RESTORED" else "QUARANTINED")
    incident.outcome = outcome
    db.add(RecoveryEvent(
        id=str(uuid4()), incident_id=incident_id, actor_id=actor_id, status=outcome,
        occurred_at=utcnow(), duration_ms=(perf_counter() - started) * 1000,
    ))
    db.commit()
    return outcome


def auto_recover(bind, agent_id, incident_id):
    started = perf_counter()
    record("recovery", "processing", "Checking for a valid checkpoint and verifying current policy.")
    with Session(bind) as db:
        try:
            outcome = recover(db, agent_id, incident_id)
            record("recovery", "restored" if outcome == "RESTORED" else "failed",
                   "Restored and verified the safe checkpoint." if outcome == "RESTORED" else "The agent remains isolated.",
                   started=started, output=outcome)
        except RecoveryConflict:
            # An intervening administrative action owns the durable outcome.
            db.rollback()
            record("recovery", "failed", "Automatic recovery did not own a recoverable incident.", started=started)
        except SQLAlchemyError:
            db.rollback()
            record("recovery", "failed", "The recovery result could not be committed.", started=started)
            LOGGER.warning("Automatic recovery could not persist. The agent remains isolated.")
