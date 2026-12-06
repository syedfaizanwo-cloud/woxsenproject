"""Apply additive Phase 2 changes using the configured PostgreSQL database."""

from sqlalchemy import text

from auth_models import RegisteredAgent, User, UserSession
from database import engine


def migrate(target=engine):
    with target.begin() as connection:
        connection.execute(text("SELECT pg_advisory_xact_lock(22002)"))
        for table in (User.__table__, UserSession.__table__, RegisteredAgent.__table__):
            table.create(connection, checkfirst=True)
        connection.execute(text("""
            ALTER TABLE audit_logs
                ADD COLUMN IF NOT EXISTS review_status VARCHAR(20) NOT NULL DEFAULT 'NOT_REQUIRED',
                ADD COLUMN IF NOT EXISTS reviewer_id VARCHAR(100),
                ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
                ADD COLUMN IF NOT EXISTS review_reason TEXT
        """))
        connection.execute(text("""
            CREATE INDEX IF NOT EXISTS idx_audit_logs_review_status ON audit_logs (review_status)
        """))
        connection.execute(text("""
            CREATE INDEX IF NOT EXISTS idx_audit_logs_pending_review_id ON audit_logs (id DESC)
            WHERE decision = 'QUARANTINE' AND review_status = 'PENDING'
        """))


if __name__ == "__main__":
    migrate()
    print("Phase 2 database migration complete.")
