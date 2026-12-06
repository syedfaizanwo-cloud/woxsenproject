from sqlalchemy.orm import Session

from models import AuditLog


def redact_arguments(arguments: dict | None) -> dict:
    """Retain only an omission marker, including when displaying legacy rows."""
    return {"redacted": True} if arguments else {}


def save_audit_log(
    db: Session,
    request_id: str,
    agent_id: str,
    role: str,
    tool_name: str,
    arguments: dict,
    risk_score: float,
    attack_vector: str,
    decision: str,
    reasoning: str,
    security_event: dict | None = None,
    execution: dict | None = None,
    execution_plan: dict | None = None,
    commit: bool = True,
):
    """
    Save an AgentLock security decision to PostgreSQL.
    """

    log = AuditLog(
        request_id=request_id,
        agent_id=agent_id,
        role=role,
        tool_name=tool_name,
        arguments=redact_arguments(arguments),
        risk_score=risk_score,
        attack_vector=attack_vector,
        decision=decision,
        reasoning=reasoning,
        security_event=security_event,
        execution=execution,
        execution_plan=execution_plan,
        review_status="PENDING" if decision == "QUARANTINE" else "NOT_REQUIRED",
    )
    db.add(log)
    db.flush()
    audit_id = log.id
    if commit:
        db.commit()
    return audit_id
