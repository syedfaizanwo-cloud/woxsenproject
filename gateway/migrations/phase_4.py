"""Add nullable execution evidence and safe synthetic plan fields."""

from sqlalchemy import text
from database import engine


def migrate(target=engine):
    with target.begin() as connection:
        connection.execute(text("SELECT pg_advisory_xact_lock(22004)"))
        connection.execute(text("""
            ALTER TABLE audit_logs
                ADD COLUMN IF NOT EXISTS execution JSONB,
                ADD COLUMN IF NOT EXISTS execution_plan JSONB
        """))


if __name__ == "__main__":
    migrate()
    print("Phase 4 database migration complete.")
