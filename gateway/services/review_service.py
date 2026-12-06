import asyncio
from datetime import datetime, timezone

from sqlalchemy import text
from sqlalchemy.orm import Session

from models import AuditLog
from auth_models import RegisteredAgent
from schemas.execution import ExecutionEvidence, ExecutionState, MockPlan
from schemas.threat import ThreatAnalysis
from services.execution import initial_execution, now, transition, update_execution
from services.mock_tools import validate_plan
from services import enterprise_tools
from services.opa_client import ENTERPRISE_POLICY_VERSION, POLICY_VERSION, evaluate_policy


def validate_approval(db, log):
    event = log.security_event or {}
    if log.execution_plan is None:
        raise ValueError("This request does not have a current, reviewable mock plan.")
    agent = db.get(RegisteredAgent, log.agent_id, with_for_update=True, populate_existing=True)
    if agent is None or not agent.enabled or not agent.credential_digest or agent.lifecycle_state != "ACTIVE":
        raise ValueError("The original agent is disabled or unavailable.")
    try:
        enterprise = enterprise_tools.sandbox_for_agent(db, agent.id, lock=True)
        if enterprise:
            plan = enterprise_tools.EnterprisePlan.model_validate(log.execution_plan)
            enterprise_tools.authorize(plan, agent.role)
            version = ENTERPRISE_POLICY_VERSION
        else:
            plan = MockPlan.model_validate(log.execution_plan)
            validate_plan(plan, agent.role)
            version = POLICY_VERSION
        if event.get("policy_version") != version:
            raise ValueError("Policy version changed.")
        if plan.tool != log.tool_name:
            raise ValueError("Plan mismatch.")
        fields = {key: event.get(key) for key in ThreatAnalysis.model_fields}
        analysis = ThreatAnalysis.model_validate(fields)
        if not analysis.authorized or analysis.verification_status != "uncertain":
            raise ValueError("Original proposal is not eligible for approval.")
        current = asyncio.run(evaluate_policy({
            "role": agent.role, "tool_name": plan.tool, "risk_score": analysis.risk_score,
            "authorized": True, "recommendation": analysis.recommended_action,
            **({"profile": "enterprise"} if enterprise else {}),
        }))
        if current != "QUARANTINE":
            raise ValueError("Policy no longer allows review.")
    except Exception:
        raise ValueError("Approval revalidation failed. The request remains pending.") from None


def review_request(
    db: Session,
    request_id: str,
    reviewer_id: str,
    status: str,
    reason: str,
):
    """
    Approve or reject a quarantined request.
    Does not execute the underlying tool.
    """

    if status not in ["APPROVED", "REJECTED"]:
        raise ValueError("Invalid review status.")

    try:
        db.execute(text("SET LOCAL lock_timeout = '3s'"))
        log = (
            db.query(AuditLog)
            .filter(AuditLog.request_id == request_id)
            .with_for_update()
            .first()
        )

        if not log:
            return None

        if log.decision != "QUARANTINE":
            raise ValueError(
                "Only quarantined requests can be reviewed."
            )

        if log.review_status != "PENDING":
            raise ValueError(
                "This request has already been reviewed."
            )

        if status == "APPROVED":
            validate_approval(db, log)
        execution = (
            ExecutionEvidence.model_validate(log.execution)
            if log.execution else initial_execution("QUARANTINE")
        )
        log.review_status = status
        log.reviewer_id = reviewer_id
        log.reviewed_at = datetime.now(timezone.utc)
        log.review_reason = "[redacted]" if reason else None
        update_execution(log, transition(execution, ExecutionState(status), completed_at=now()))

        db.commit()
        db.refresh(log)

        return log

    except Exception:
        db.rollback()
        raise
