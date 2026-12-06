"""Create isolated enterprise sandboxes and compatible checkpoint storage."""
from sqlalchemy import text

import auth_models  # Populate FK metadata.
import models
from database import engine
from enterprise_models import EnterpriseRun, EnterpriseSandbox


def migrate(target=engine):
    with target.begin() as connection:
        connection.execute(text("SELECT pg_advisory_xact_lock(22009)"))
        connection.execute(text("ALTER TABLE synthetic_checkpoints ADD COLUMN IF NOT EXISTS enterprise_state JSONB"))
        for model in (EnterpriseSandbox, EnterpriseRun):
            model.__table__.create(connection, checkfirst=True)


if __name__ == "__main__":
    migrate()
    print("Phase 9 migration complete.")
