from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from database import Base


class WorkflowMember(Base):
    __tablename__ = "synthetic_workflow_members"

    agent_id: Mapped[str] = mapped_column(ForeignKey("auth_agents.id"), primary_key=True)
    workflow_id: Mapped[str] = mapped_column(String(36), index=True)
    upstream_id: Mapped[str | None] = mapped_column(ForeignKey("auth_agents.id"))
    position: Mapped[int] = mapped_column(Integer)
    progress: Mapped[int] = mapped_column(Integer, default=0)
    memory: Mapped[str] = mapped_column(String(20), default="READY")


class SafeCheckpoint(Base):
    __tablename__ = "synthetic_checkpoints"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    agent_id: Mapped[str] = mapped_column(ForeignKey("auth_agents.id"), index=True)
    workflow_id: Mapped[str] = mapped_column(String(36))
    progress: Mapped[int] = mapped_column(Integer)
    memory: Mapped[str] = mapped_column(String(20))
    schema_version: Mapped[int] = mapped_column(Integer)
    lifecycle_revision: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    fingerprint: Mapped[str] = mapped_column(String(64))
    enterprise_state: Mapped[dict | None] = mapped_column(JSONB(none_as_null=True))


class AgentIncident(Base):
    __tablename__ = "agent_incidents"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    agent_id: Mapped[str] = mapped_column(ForeignKey("auth_agents.id"), index=True)
    origin_agent_id: Mapped[str] = mapped_column(ForeignKey("auth_agents.id"))
    request_id: Mapped[str] = mapped_column(ForeignKey("audit_logs.request_id"))
    category: Mapped[str] = mapped_column(String(64))
    safe_revision: Mapped[int] = mapped_column(Integer)
    opened_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    outcome: Mapped[str] = mapped_column(String(32), default="QUARANTINED")
    checkpoint_id: Mapped[str | None] = mapped_column(ForeignKey("synthetic_checkpoints.id"))
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class RecoveryEvent(Base):
    __tablename__ = "agent_recovery_events"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    incident_id: Mapped[str] = mapped_column(ForeignKey("agent_incidents.id"), index=True)
    actor_id: Mapped[str | None] = mapped_column(ForeignKey("auth_users.id"))
    status: Mapped[str] = mapped_column(String(32))
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    duration_ms: Mapped[float | None]
