from datetime import datetime

from sqlalchemy import Boolean, CheckConstraint, DateTime, ForeignKey, Integer, String, Text, func, true
from sqlalchemy.orm import Mapped, mapped_column

from database import Base


class User(Base):
    __tablename__ = "auth_users"
    __table_args__ = (CheckConstraint("role IN ('admin', 'developer', 'viewer')"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    email: Mapped[str] = mapped_column(String(254), unique=True)
    password_hash: Mapped[str] = mapped_column(Text)
    role: Mapped[str] = mapped_column(String(16))
    enabled: Mapped[bool] = mapped_column(Boolean, server_default=true())


class UserSession(Base):
    __tablename__ = "auth_sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("auth_users.id"), index=True)
    refresh_id: Mapped[str] = mapped_column(String(36))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class RegisteredAgent(Base):
    __tablename__ = "auth_agents"
    __table_args__ = (
        CheckConstraint("role IN ('developer', 'viewer')"),
        CheckConstraint("lifecycle_state IN ('ACTIVE', 'QUARANTINED', 'RECOVERING', 'DISABLED')"),
        CheckConstraint("lifecycle_revision >= 0"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    role: Mapped[str] = mapped_column(String(16))
    credential_digest: Mapped[str | None] = mapped_column(String(64))
    enabled: Mapped[bool] = mapped_column(Boolean, server_default=true())
    created_by: Mapped[str] = mapped_column(ForeignKey("auth_users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    lifecycle_state: Mapped[str] = mapped_column(String(16), server_default="ACTIVE")
    lifecycle_revision: Mapped[int] = mapped_column(Integer, server_default="0")
    incident_id: Mapped[str | None] = mapped_column(String(36))
    lifecycle_updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
