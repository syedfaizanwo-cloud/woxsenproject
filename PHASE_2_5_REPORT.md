# AgentLock 2.0 Phase 2.5 deployment report

## Deployment and data preservation

- Continued on `feature/phase-2-zero-trust` at `e6217c5`. Existing implementation, reports, recovered assets and Adaption AI datasets were preserved. No commits or pushes were made.
- Verified that the configured target is the local Compose PostgreSQL database `agentlock`, schema `public`. Created and catalog-checked a custom-format backup before migration. It is stored under ignored `gateway/.venv` as `phase25-agentlock-20261205T154225Z.pgdump`. The backup contains local database contents and should be treated as sensitive.
- Applied the existing additive migration twice. All three authentication tables were present and the 11 existing audit rows matched the pre-migration snapshot. Added a partial index for pending review, reapplied the migration twice, and confirmed those same 11 rows were unchanged.
- Generated a cryptographically random signing secret in ignored `gateway/.env`. The secret value was kept out of tool output and reports. Configured Redis and PostgreSQL endpoints use explicit IPv4 loopback after hostname-based connections stalled under Windows.
- Recreated the three Compose containers using the existing named volumes. Docker inspection verified that PostgreSQL, Redis and OPA publish only on `127.0.0.1` and that PostgreSQL and Redis retained their original volume names. PostgreSQL and Redis were healthy. The versioned OPA API passed live behavior checks.

## OPA and readiness

OPA was configured to load its mounted directory at startup without watching for changes, so the running server retained its earlier policy. Recreation and a subsequent OPA restart loaded and verified the updated file. The gateway now requires the expected version and a valid decision; stale, malformed or unavailable responses fail closed. The existing raw OPA decision route is preserved.

| Live OPA input | Result |
| --- | --- |
| Developer, allowlisted read, risk 0.05 | ALLOW |
| Developer, allowlisted read, risk 0.60 | QUARANTINE |
| Developer, allowlisted read, risk 0.90 | BLOCK |
| Viewer, read, risk 0.60 | BLOCK |
| Developer, unlisted tool, risk 0.60 | BLOCK |

`/health` remains liveness. `/ready` verifies PostgreSQL schema access, Redis PING, all five versioned OPA decisions and usable signing key configuration. The configured gateway behind loopback HTTPS returned 200 with all checks true. The initial rollout returned 503 while local dependency connections timed out. The IPv4 endpoint changes and connection/readiness changes resolved that result.

## Review queue and privacy

PostgreSQL is the source of pending state. A single audit insert creates each quarantine entry. The existing unique request ID prevents duplicates. Admin review locks and updates that same row. The review endpoint preserves response keys, and `SYNCED` represents removal from the PostgreSQL pending view. The queue lists up to 200 rows per page with an indexed cursor. Redis remains in use for authentication throttling. The historical Redis queue is left intact and is outside review reads and writes, so stale projection entries cannot reappear in the active queue.

New audit rows store an omission marker for arguments. Review free text is replaced by an omission marker. Legacy argument and review text are masked on API reads and left intact at rest. Audit evidence retains identifiers, tool name, policy decision, risk score, category, status, reviewer and timestamps. Rejected audit writes fail closed. Approval and rejection record a decision and report `NOT_EXECUTED`.

## Live verification and tests

| Check | Result |
| --- | --- |
| Configured FastAPI and production Next.js | Started on loopback. HTTPS readiness returned 200. The login page and unauthenticated dashboard route denial were verified. Local test TLS uses a self-signed certificate trusted explicitly by the HTTP client. |
| Live HTTPS authentication and gateway smoke | Passed against an isolated test schema on the same PostgreSQL server, with the configured signing key, Redis and OPA. Verified login, agent creation, ALLOW, BLOCK, QUARANTINE, exclusion of forbidden proposals, duplicate refusal, redacted queue records, both review decisions, correct reviewer attribution, revocation and logout. No tool was executed. |
| Configured schema operator smoke | PASS reported by the operator. Configured PostgreSQL independently confirmed enrolled smoke agents, decisions, reviewer attribution and revocation. |
| Backend regression and integration | Final opt-in run passed 25 tests in 27.907 seconds, with 0 failures and 0 skips. Includes live policy routing, queue pagination and duplicate refusal, Redis outage with login fail-closed and review still available, real OPA connection failure, read-only PostgreSQL refusal and approval retry. An intermediate post-fix run also passed 25 tests in 292.669 seconds while using the earlier PostgreSQL hostname configuration. |
| Initial backend run | 14 passed and 11 failed, with zero skipped. Login returned 503 while the old Redis hostname connection timed out. |
| Frontend lint and installed Python requirements | Lint exited 0 with 0 errors and 22 existing warnings. The Python consistency check found no broken requirements. |
| TypeScript | Standalone `tsc --noEmit --incremental false` passed. |
| Production build | Passed, including Next.js TypeScript checks and the dynamic session boundary. |
| Compose and OPA source | Compose configuration validated. OPA strict policy check passed. Live services tested separately. |

## Modified files

| Area | Files |
| --- | --- |
| Deployment and schema | `gateway/.env.example`, ignored `gateway/.env`, `gateway/database.py`, `gateway/migrations/phase_2.py`, `gateway/policies/rules.rego` |
| Gateway and services | `gateway/main.py`, `gateway/services/auth.py`, `gateway/services/cache.py`, `gateway/services/audit_logger.py`, `gateway/services/opa_client.py`, `gateway/services/quarantine.py`, `gateway/services/readiness.py`, `gateway/services/review_service.py` |
| Verification and docs | `gateway/tests/test_phase2_auth.py`, `gateway/scripts/verify_local.py`, `README.md`, `AGENTLOCK_PROGRESS_REPORT.md`, `PHASE_2_5_REPORT.md` |

Existing uncommitted Phase 1 and Phase 2 changes remain on the branch. Git showed 23 tracked modifications and 27 untracked files, with no reported deletions. The earlier Phase 2 loopback bindings in `gateway/docker-compose.yml` were applied to the running containers. Phase 2.5 changes required no dashboard redesign or tracked frontend edits.

## Limitations and Phase 3 gate

- Dashboard telemetry and review controls still use fixtures. Phase 2.5 verifies the authenticated API path. Policy decisions continue to require a separate caller or tool adapter to enforce execution.
- Historical database and backup contents can include raw data and need controlled access. TLS verification here is local and does not establish the security of any shared deployment.
- Browser-only sidebar Sign out was outside direct observation. Operator-session revocation and anonymous access denial were independently confirmed. The dashboard feature pages still use fixtures.

## Attended operator verification

- The operator confirmed successful browser login and reported the configured administrator smoke output: `PASS: login, decisions, redacted queue, reviews, revocation and logout. No tool was executed.` The smoke logout is an API check. Browser logout was outside direct observation.

- Confirmed the running dashboard at `https://localhost:3443/` and verified that the gateway uses local PostgreSQL database `agentlock`, schema `public`. The HTTPS login page and readiness endpoint returned 200. An anonymous request to Overview redirected to sign-in, and `/v1/auth/me` returned 401.
- Provided the operator with a browser smoke test that uses the existing signed-in session. It checks Admin identity, agent registration, ALLOW, BLOCK, two QUARANTINE decisions, approval and rejection with the operator's reviewer ID, queue removal, agent revocation, and logout. It submits synthetic proposals and executes no tools.
- The operator reported seeing PASS after running the manual smoke instructions. Read-only inspection of the configured database confirmed four operator-created smoke agents, all disabled with credential digests cleared. Their audit rows contain two ALLOW, six BLOCK and four QUARANTINE decisions. Two quarantines ended APPROVED and two ended REJECTED, all attributed to the operator. None of those four rows remains pending. The database also shows revoked operator sessions.

**READY FOR PHASE 3: YES.** The manually initiated operator smoke passed against the configured local stack, and the configured database independently corroborates the decisions, reviews and revocation. The previous isolated HTTPS tests remain separate evidence. No tool executed and no Phase 3 work was started.
