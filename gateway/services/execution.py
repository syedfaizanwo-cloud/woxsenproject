"""Transactional state handling and the sole invocation boundary."""

import asyncio
from datetime import datetime, timezone
from time import perf_counter

from sqlalchemy import select, text
from sqlalchemy.orm import Session

from auth_models import RegisteredAgent
from models import AuditLog
from schemas.execution import ExecutionEvidence, ExecutionState, MockPlan, MockResult
from services import enterprise_tools, mock_tools
from recovery_models import WorkflowMember
from services.recovery import checkpoint_success, safe_state

S = ExecutionState
TRANSITIONS = {
    S.RECEIVED: {S.ANALYZING},
    S.ANALYZING: {S.ALLOWED, S.BLOCKED, S.PENDING_REVIEW},
    S.ALLOWED: {S.EXECUTING},
    S.PENDING_REVIEW: {S.APPROVED, S.REJECTED},
    S.EXECUTING: {S.EXECUTED, S.FAILED, S.CANCELLED},
}


def now():
    return datetime.now(timezone.utc).isoformat()


def transition(evidence: ExecutionEvidence, state: ExecutionState, **changes) -> ExecutionEvidence:
    if state not in TRANSITIONS.get(evidence.state, ()):
        raise ValueError("Invalid execution state transition.")
    return ExecutionEvidence.model_validate({**evidence.model_dump(), **changes, "state": state})


def initial_execution(decision: str) -> ExecutionEvidence:
    state = {"ALLOW": S.ALLOWED, "BLOCK": S.BLOCKED, "QUARANTINE": S.PENDING_REVIEW}[decision]
    evidence = transition(transition(ExecutionEvidence(), S.ANALYZING), state)
    if state == S.ALLOWED:
        return transition(evidence, S.EXECUTING, attempts=1, invocation="UNKNOWN")
    return evidence


def update_execution(log: AuditLog, evidence: ExecutionEvidence):
    log.execution = evidence.model_dump(mode="json")
    log.security_event = {
        **(log.security_event or {}), "execution": log.execution, "decision": log.decision,
        "review_status": log.review_status, "reviewer_id": log.reviewer_id,
        "reviewed_at": log.reviewed_at.isoformat() if log.reviewed_at else None,
    }


def _invoke(entry: mock_tools.ToolDefinition, plan: MockPlan) -> MockResult:
    async def bounded_call():
        return await asyncio.wait_for(entry.handler(plan), timeout=mock_tools.TIMEOUT_SECONDS)

    result = asyncio.run(bounded_call())
    return MockResult.model_validate(result.model_dump())


def settle_claim(
    db: Session, audit_id: int, agent_id: str, credential_digest: str,
    policy_input: dict, evaluate_policy, lifecycle_revision: int,
):
    """Settle only the claim just inserted by this request. No replay entry point."""
    db.execute(text("SET LOCAL lock_timeout = '3s'"))
    agent = db.get(RegisteredAgent, agent_id, with_for_update=True, populate_existing=True)
    log = db.scalar(select(AuditLog).where(AuditLog.id == audit_id).with_for_update())
    if log is None or log.agent_id != agent_id or log.decision != "ALLOW":
        raise ValueError("Execution claim missing.")
    evidence = ExecutionEvidence.model_validate(log.execution)
    if evidence.state != S.EXECUTING or evidence.attempts != 1:
        raise ValueError("Execution claim already settled.")

    result = None
    failure = None
    enterprise = None
    if (
        agent is None or not agent.enabled or agent.credential_digest != credential_digest
        or agent.lifecycle_state != "ACTIVE" or agent.lifecycle_revision != lifecycle_revision
    ):
        failure = "agent_unavailable"
    else:
        member = db.get(WorkflowMember, agent.id)
        if member and not safe_state(member.progress, member.memory):
            failure = "workflow_unverified"
        try:
            enterprise = enterprise_tools.sandbox_for_agent(db, agent_id, lock=True)
            if enterprise is None:
                plan = MockPlan.model_validate(log.execution_plan)
                entry = mock_tools.validate_plan(plan, agent.role)
            else:
                plan = enterprise_tools.EnterprisePlan.model_validate(log.execution_plan)
                enterprise_tools.authorize(plan, agent.role)
                if plan.tool == "simulate_send_email":
                    draft = enterprise_tools.SandboxState.model_validate(enterprise.state).draft
                    if draft is None or draft.template != "summary":
                        raise ValueError("Draft unavailable for approved simulation.")
        except ValueError:
            failure = "registry_changed"
        if failure is None:
            try:
                if asyncio.run(evaluate_policy({**policy_input, "role": agent.role})) != "ALLOW":
                    failure = "policy_changed"
            except Exception:
                failure = "policy_changed"
    if failure:
        evidence = transition(
            evidence, S.CANCELLED, invocation="NOT_INVOKED", completed_at=now(), failure=failure,
        )
        log.decision = "BLOCK"
        log.reasoning += " Execution authorization changed before invocation."
    else:
        started_at = now()
        started = perf_counter()
        state = S.EXECUTED
        try:
            with db.begin_nested():
                result = _invoke(entry, plan) if enterprise is None else enterprise_tools.invoke(enterprise, plan)
                checkpoint_success(db, agent, plan, result, enterprise)
        except TimeoutError:
            state, failure = S.FAILED, "tool_timeout"
        except Exception:
            state, failure = S.FAILED, "tool_failure"
            result = None
        evidence = transition(
            evidence, state, invocation="INVOKED", started_at=started_at, completed_at=now(),
            duration_ms=(perf_counter() - started) * 1000,
            result_count=len(result.items) if result else None, failure=failure,
        )
    decision = log.decision
    update_execution(log, evidence)
    db.commit()
    return decision, evidence, result
