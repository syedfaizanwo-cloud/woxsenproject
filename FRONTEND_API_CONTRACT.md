# Frontend API Contract

For Shahid. The schema is in [openapi.json](openapi.json). Regenerate it from gateway with `python -m scripts.export_openapi`. It includes cookie and agent credential metadata for routes whose authentication is enforced by custom gateway dependencies.

## Run and connect

1. Fetch and create a separate worktree from origin/feature/agentlock-final if your current workspace has changes.
2. Follow the [README](README.md) to start PostgreSQL, Redis, OPA and FastAPI and apply the migrations. Use `python -m scripts.create_user operator@example.com --role admin` in gateway if an administrator is needed. Enter the password privately.
3. From dashboard, run `npm ci` and `npm run dev`. With separate local ports, set ignored dashboard/.env.local to `NEXT_PUBLIC_AGENTLOCK_API_URL=http://localhost:8000` and set the gateway origin to `http://localhost:3000`. Use localhost for both services. HTTP development requires the local-only `AUTH_SECURE_COOKIES=false` configuration. The configured demo uses the same HTTPS origin at https://localhost:3443.
4. Keep using `dashboard/src/lib/api.ts` and `dashboard/src/lib/session.ts`. Send `credentials: "include"` on browser requests and `X-AgentLock-Request: 1` for browser POSTs. The browser supplies Origin. Keep provider and agent credentials in the gateway.

## Routes Shahid should use

| UI | Routes | Contract |
| --- | --- | --- |
| Session | POST /v1/auth/login, GET /v1/auth/me, POST /v1/auth/refresh, POST /v1/auth/logout | Login takes email and password. It sets HttpOnly cookies. Refresh is serialized by the session helper. Logout returns 204 |
| Overview, agents, incidents and reports | GET /v1/dashboard/overview, /agents, /incidents, /metrics | Read access for authenticated dashboard roles. Render actual values and distinguish missing measurements from zero |
| Monitoring and threats | GET /v1/dashboard/logs?limit=100 | Persisted events and decisions. Administrator-only arguments are redacted |
| Human review | GET /v1/dashboard/quarantine, POST /v1/dashboard/approve/{request_id}, POST /v1/dashboard/reject/{request_id} | Administrator only. Mutation body contains reason. Review records a decision without dispatching a tool |
| Provider, datasets and state | GET /v1/enterprise/provider, /datasets, /state | Administrator only. An absent export is NOT IMPORTED and has no record count |
| Arena comparison | POST /v1/enterprise/compare | Body uses scenario, preserve_state and a client-generated progress_id UUID. Fresh state is the default. Preserving state keeps a prior eligible checkpoint |
| Arena progress and evidence | GET /v1/enterprise/progress/{progress_id}, /runs, /runs/{run_id}/decisions | Owner-scoped. A short-lived progress lookup can return 404 before its lease is acquired. Completed evidence remains in history |
| Synthetic reset | POST /v1/enterprise/reset or /reset/{mode} | Requires administrator access and UI confirmation. Applies only to that owner's synthetic sandbox. It preserves run history |
| Settings | GET /ready | Actual PostgreSQL, Redis, OPA and JWT readiness. Local policy preview controls have no server mutation |

## Correctness rules

- Use the existing fixed scenario selector and the gateway's returned details. The comparison timeout is 105 seconds. Poll progress once per 500 ms at most while a run is pending. Stop on terminal status or unmount.
- A timed-out mutation may already have completed. Check progress and persisted history before starting a new comparison. Display 409 as a conflict and 503 as unavailable.
- Keep final decision, OPA output and handler invocation distinct. A completed model run can contain zero tool calls. A BLOCK with NOT_INVOKED means the handler did not run.
- Use server stage timestamps and correlation IDs. A restoration is successful when recorded as RESTORED. Resumption requires a new request by the same restored agent and recorded execution.
- Keep both model advisers outside UI decision logic. Their results can disagree with deterministic classification or be unavailable. Show them as separate evidence.
- Preserve the current responsive design and scope all development and testing to fictional sandbox resources.

## Phase 21 contract freeze

The regenerated OpenAPI schema is byte-identical to the published artifact. Advisory transport reuse and the Windows launcher preserve existing API schemas. Keep the existing authenticated helpers, active progress polling and terminal-status handling. Future backend work is limited to verified defects or security maintenance.
