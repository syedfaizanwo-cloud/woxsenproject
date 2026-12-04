from sqlalchemy.orm import Session

from models import AuditLog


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
):
    """
    Save an AgentLock security decision to PostgreSQL.
    """

    log = AuditLog(
    request_id=request_id,
    agent_id=agent_id,
    role=role,
    tool_name=tool_name,
    arguments=arguments,
    risk_score=risk_score,
    attack_vector=attack_vector,
    decision=decision,
    reasoning=reasoning,

    # Automatically assign human review status
    review_status=(
        "PENDING"
        if decision == "QUARANTINE"
        else "NOT_REQUIRED"
    ),
)

    try:
        db.add(log)
        db.commit()
        db.refresh(log)
        return log

    except Exception:
        db.rollback()
        raise