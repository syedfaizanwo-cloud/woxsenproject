# AgentLock 2.0 Phase 2 report

Development branch `feature/phase-2-zero-trust`, branched from `feature/ai-security-analyzer` at `e6217c5`. Existing audit, dataset and recovery files were preserved. Phase 3 was outside this work.

**Independent follow-up:** All 23 tests passed again in 4.806 seconds, with zero failures and zero skips. Lint, standalone TypeScript checking and the production build passed. The configured database contained none of the three Phase 2 tables, and the configured signing key failed the minimum-length check. Existing service containers still published on all interfaces. The live OPA server returned QUARANTINE for a medium-risk Viewer read and a medium-risk unlisted Developer tool, while evaluation of the mounted current file returned BLOCK for the Viewer read. This demonstrates that the running policy differs from the source. The earlier local HTTP smoke test used an isolated schema and an ephemeral signing key. These were review findings only. See the [consolidated progress report](AGENTLOCK_PROGRESS_REPORT.md).

## Implemented features

- PostgreSQL user, session and registered-agent tables. User provisioning is through an interactive CLI with trusted database access. Passwords use Argon2id with rehash on login when the parameters change.
- HS256 access and refresh JWTs with issuer, audience, token type, timestamps and session identifiers checked. The access lifetime is five minutes and the absolute session lifetime is eight hours. Refresh rotation is serialized with a row lock. Reuse of a rotated token revokes its session. Logout revokes the database session and clears both cookies. Every access check reads the database session and user's current enabled status and role.
- Browser credentials use HttpOnly, SameSite=Strict, Secure host-only cookies in deployed mode. Exact CORS origins and an origin plus custom-header requirement protect browser state changes. API responses include `Cache-Control: no-store`. Validation responses omit submitted fields. Redis applies IP and account login limits and an IP refresh limit, with requests rejected if the limiter is unavailable.
- Admins can read raw audit arguments, inspect the quarantine queue, approve or reject requests, and register or revoke agents. Developers and viewers can read filtered audit logs. The database user ID is recorded as reviewer.
- Each agent has a UUID and a one-time 256-bit random credential. PostgreSQL stores the SHA-256 digest. The gateway authenticates every proposal, derives role and ID from the registered agent, and rejects unknown, disabled, and revoked identities. Proposed tool arguments are checked for valid JSON and bounded serialized size. OPA evaluates tool authorization before the risk tiers so forbidden tools cannot enter review.
- The existing login submits to FastAPI and shows backend errors. The dashboard requires a server-side session check and revalidates in the browser on navigation, focus and a timer. It refreshes expired access sessions where possible. Sign-out uses backend revocation. Dashboard appearance and existing fixture behavior are preserved. The existing lint blockers in theme, alarm preferences, and chart calculation were corrected.

The [README](README.md#roles-and-api) lists current API bodies, headers, roles and status codes.

## Database migration

1. From `gateway`, install `requirements.txt` and configure `DATABASE_URL` for the intended PostgreSQL database. For a fresh local installation, start Compose and let `init.sql` create the audit table. For an existing installation, use its current database and volume.
2. Run `python -m migrations.phase_2`. It runs in a PostgreSQL transaction under an advisory lock, creates the three authentication tables and adds missing review columns and their index to `audit_logs`. It is safe to rerun. It leaves pre-existing audit fields and records intact.
3. Set the JWT key and exact origins, then provision the first operator with `python -m scripts.create_user operator@example.com --role admin`. Enter the password at the prompt. Restart FastAPI and rebuild Next.js with the configured frontend API URL. Apply updated Compose configuration with `docker compose up -d` where appropriate, which uses the existing named volumes.

The migration ran twice on an isolated schema initialized from the existing `init.sql`. A pre-migration audit row remained readable after both runs. The shared database schema and its existing rows were outside the migration execution.

## Actual verification

| Command or check | Observed result |
| --- | --- |
| `AGENTLOCK_RUN_DB_TESTS=1 python -B -m unittest discover -s tests` from `gateway` | 23 passed, including 12 existing analyzer tests and 11 new authentication tests. The latest run took 4.584 seconds. One TestClient dependency deprecation warning. |
| Authentication integration tests | Verified valid and invalid login, expired and invalid JWTs, refresh rotation and replay, logout, disabled users, origin rejection, error redaction, and rate limiting. |
| Authorization integration tests | Verified unauthenticated API denial, role restrictions, agent impersonation prevention and credential revocation, denial of unauthorized approvals and rejections, authenticated reviewer attribution, and fail-closed policy errors. PostgreSQL and Redis were live; selected policy paths used controlled test responses. |
| `docker compose config --quiet`, OPA strict check and OPA evaluations | Passed. With risk 0.60, the updated policy returned QUARANTINE for an authorized developer read and BLOCK for a viewer read. |
| `python -m pip check` | Passed. |
| `npm.cmd run lint` | Passed with 0 errors and 22 existing warnings. |
| `node_modules/.bin/tsc.cmd --noEmit --incremental false` | Passed. |
| `npm.cmd run build` | Passed. Dashboard routes use partial prerendering with a dynamic session boundary. |
| Local production Next.js and FastAPI HTTP smoke test | Passed credentialed CORS, login, session check, authenticated dashboard response, a registered developer agent ALLOW through live OPA, and logout. Anonymous and logged-out direct dashboard requests returned a streamed redirect to the login page. The test used an isolated PostgreSQL schema and loopback HTTP. |

Browser interaction automation, deployed HTTPS verification, dependency advisory scans, and a migration against the shared database were outside the executed checks.

## Remaining issues and security limitations

- Dashboard data and review controls still use the existing demo fixtures. The authenticated backend endpoints are available independently. Review records a decision and does not execute the proposed tool. The architecture still relies on a trusted caller to enforce gateway decisions.
- Quarantine writes and cleanup still span Redis and PostgreSQL without a reconciliation worker. Audit arguments and pending payloads are still retained and visible to authorized admins. Broader redaction, retention policy and execution orchestration remain open.
- User administration is through the provisioning CLI and trusted database administration. Password reset, MFA, agent credential rotation in place and expired session cleanup are outside this implementation. Revoking an agent requires provisioning a new identity if it needs to return to service.
- Browser and API deployment requires a shared browser-facing hostname, HTTPS and a strong secret. The local HTTP smoke test explicitly used the loopback-only insecure-cookie setting. At the ingress, cap whole request bodies and configure the trusted proxy chain for IP-based throttling. Rate limiting here covers login and refresh, and fixed-window limits do not provide distributed abuse prevention by themselves. A credential already authorized for an in-flight request may complete while revocation is taking effect.
- A fresh Compose deployment binds PostgreSQL, Redis and OPA to loopback. Existing running containers retain their prior bindings until the operator reapplies the Compose configuration. The live runtime risk scorer and dataset evaluation limitations from the audit remain.

## Modified files

| Area | Files |
| --- | --- |
| Gateway authentication | `gateway/auth_models.py`, `gateway/auth_settings.py`, `gateway/auth_routes.py`, `gateway/schemas/auth.py`, `gateway/services/auth.py` |
| Protected routes and policy | `gateway/main.py`, `gateway/schemas/gateway.py`, `gateway/schemas/review.py`, `gateway/policies/rules.rego` |
| Database, configuration and verification | `gateway/migrations/phase_2.py`, `gateway/scripts/create_user.py`, `gateway/tests/test_phase2_auth.py`, `gateway/.env.example`, `gateway/docker-compose.yml`, `gateway/requirements.txt` |
| Dashboard authentication | `dashboard/src/app/page.tsx`, `dashboard/src/app/(dashboard)/layout.tsx`, `dashboard/src/components/AuthGuard.tsx`, `dashboard/src/components/Sidebar.tsx`, `dashboard/src/lib/api.ts`, `dashboard/src/lib/session.ts`, `dashboard/.env.example`, `dashboard/.gitignore` |
| Dashboard lint fixes | `dashboard/src/components/ThemeProvider.tsx`, `dashboard/src/app/(dashboard)/settings/page.tsx`, `dashboard/src/app/(dashboard)/threats/page.tsx` |
| Documentation | `README.md`, `gateway/API_INTEGRATION.md`, `PHASE_2_REPORT.md` |
