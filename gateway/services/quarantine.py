from sqlalchemy import select
from sqlalchemy.orm import Session

from models import AuditLog
from services.audit_logger import redact_arguments


def get_quarantined_requests(db: Session, limit: int, before_id: int | None):
    query = select(AuditLog).where(
        AuditLog.decision == "QUARANTINE",
        AuditLog.review_status == "PENDING",
    )
    if before_id is not None:
        query = query.where(AuditLog.id < before_id)
    rows = db.scalars(query.order_by(AuditLog.id.desc()).limit(limit + 1)).all()
    page = rows[:limit]
    return {
        "total": len(page),
        "requests": [
            {
                "request_id": row.request_id,
                "agent_id": row.agent_id,
                "role": row.role,
                "tool_name": row.tool_name,
                "arguments": redact_arguments(row.arguments),
            }
            for row in page
        ],
        "next_before_id": page[-1].id if len(rows) > limit else None,
    }
