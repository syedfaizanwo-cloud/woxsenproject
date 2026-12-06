from sqlalchemy import (
    BigInteger,
    Column,
    DateTime,
    Float,
    Index,
    String,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB

from database import Base


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(BigInteger, primary_key=True, index=True)

    request_id = Column(String(100), unique=True, nullable=False)
    agent_id = Column(String(100), nullable=False)
    role = Column(String(50), nullable=False)

    tool_name = Column(String(100), nullable=False)
    arguments = Column(JSONB, nullable=False, default=dict)

    risk_score = Column(Float, nullable=False, default=0.0)
    attack_vector = Column(String(100))

    decision = Column(String(20), nullable=False)
    reasoning = Column(Text)
    security_event = Column(JSONB(none_as_null=True), nullable=True)
    execution = Column(JSONB(none_as_null=True), nullable=True)
    execution_plan = Column(JSONB(none_as_null=True), nullable=True)

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
    )

    # Human review fields
    review_status = Column(
        String(20),
        nullable=False,
        default="NOT_REQUIRED",
        server_default="NOT_REQUIRED",
    )

    reviewer_id = Column(
        String(100),
        nullable=True,
    )

    reviewed_at = Column(
        DateTime(timezone=True),
        nullable=True,
    )

    review_reason = Column(
        Text,
        nullable=True,
    )

    __table_args__ = (
        Index("idx_audit_logs_created_at", created_at.desc()),
        Index("idx_audit_logs_decision", decision),
        Index("idx_audit_logs_agent_id", agent_id),
        Index("idx_audit_logs_review_status", review_status),
    )
