from datetime import datetime, timezone

from sqlalchemy.orm import Session

from models import AuditLog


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

        log.review_status = status
        log.reviewer_id = reviewer_id
        log.reviewed_at = datetime.now(timezone.utc)
        log.review_reason = reason

        db.commit()
        db.refresh(log)

        return log

    except Exception:
        db.rollback()
        raise