from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from database import Base


class EnterpriseSandbox(Base):
    __tablename__ = "enterprise_sandboxes"
    owner_id: Mapped[str] = mapped_column(ForeignKey("auth_users.id"), primary_key=True)
    mode: Mapped[str] = mapped_column(String(8), primary_key=True)
    agent_id: Mapped[str | None] = mapped_column(ForeignKey("auth_agents.id"), unique=True)
    state: Mapped[dict] = mapped_column(JSONB)


class EnterpriseRun(Base):
    __tablename__ = "enterprise_runs"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    owner_id: Mapped[str] = mapped_column(ForeignKey("auth_users.id"), index=True)
    mode: Mapped[str] = mapped_column(String(8))
    scenario: Mapped[str] = mapped_column(String(40))
    evidence: Mapped[dict] = mapped_column(JSONB)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
