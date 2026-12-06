"""Add lifecycle and synthetic recovery tables without rewriting audit rows."""
from sqlalchemy import text
from auth_models import RegisteredAgent  # Resolve agent and operator foreign keys.
from database import engine
from models import AuditLog  # Resolve the incident foreign key.
from recovery_models import AgentIncident, RecoveryEvent, SafeCheckpoint, WorkflowMember


def migrate(target=engine):
    with target.begin() as connection:
        connection.execute(text("SELECT pg_advisory_xact_lock(22005)"))
        connection.execute(text("""
            ALTER TABLE auth_agents
                ADD COLUMN IF NOT EXISTS lifecycle_state VARCHAR(16) NOT NULL DEFAULT 'ACTIVE'
                    CHECK (lifecycle_state IN ('ACTIVE', 'QUARANTINED', 'RECOVERING', 'DISABLED')),
                ADD COLUMN IF NOT EXISTS lifecycle_revision INTEGER NOT NULL DEFAULT 0
                    CHECK (lifecycle_revision >= 0),
                ADD COLUMN IF NOT EXISTS incident_id VARCHAR(36),
                ADD COLUMN IF NOT EXISTS lifecycle_updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        """))
        for model in (WorkflowMember, SafeCheckpoint, AgentIncident, RecoveryEvent):
            model.__table__.create(connection, checkfirst=True)


if __name__ == "__main__":
    migrate()
    print("Phase 5 database migration complete.")
