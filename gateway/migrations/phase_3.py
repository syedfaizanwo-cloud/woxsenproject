"""Add structured findings and bounded-history lookup without rewriting legacy rows."""
from sqlalchemy import text

from database import engine


def migrate(target=engine):
    with target.begin() as connection:
        connection.execute(text("SELECT pg_advisory_xact_lock(22003)"))
        connection.execute(text("ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS security_event JSONB"))
        connection.execute(text("""
            CREATE INDEX IF NOT EXISTS idx_audit_logs_agent_recent
            ON audit_logs (agent_id, created_at DESC, id DESC)
        """))


if __name__ == "__main__":
    migrate()
    print("Phase 3 database migration complete.")
