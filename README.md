# AgentLock 2.0

Phase 9 adds Admin-only Alpha and Omega synthetic comparisons through Adaption. Apply `python -m migrations.phase_9` from `gateway` after Phase 5, reload the OPA policy and restart FastAPI. See the [Phase 9 report](PHASE_9_REPORT.md) for the execution boundary, API and measured provider status.

## Hackathon demo

The local production dashboard is available at `https://localhost:3443/` when the loopback HTTPS setup is running. For a fresh development setup, use `http://localhost:3000/` with FastAPI on `http://localhost:8000`. Keep both URLs on the same hostname.

1. Install Python dependencies with `python -m pip install -r requirements.txt` from `gateway`. Configure the ignored `.env` from `.env.example`. Set the allowed dashboard origin, a strong signing secret and loopback service URLs. Use `AUTH_SECURE_COOKIES=false` only for local HTTP development.
2. Run `docker compose up -d --wait`. Apply `python -m migrations.phase_2` through `python -m migrations.phase_5` in order. Ensure OPA has loaded `authorization-first-v2` and check `/ready`. Start FastAPI with `python -m uvicorn main:app --host 127.0.0.1 --port 8000` for the HTTP setup.
3. If needed, provision the operator with `python -m scripts.create_user operator@example.com --role admin` and enter the password at the hidden prompt. From `dashboard`, set `NEXT_PUBLIC_AGENTLOCK_API_URL` in ignored `.env.local`, then run `npm ci` and `npm run dev`.
4. Sign in as the administrator and open **Attack Simulator → Run live recovery demo**. Wait for the request IDs and outcomes. The server enrolls a source and dependent agent, runs a legitimate read, checkpoints it, blocks a synthetic threat, restores the source, verifies that the dependent stays blocked and the unrelated agent runs, and resumes the source with a new request ID.
5. Open **Monitoring**, **AI Agents**, **Overview**, or **Threat Intelligence** to find persisted outcomes. **Human Review** lists live pending requests and records decisions without executing them. **Security Reports** displays the recorded test and evaluation scopes.

The FastAPI projections are `GET /v1/dashboard/{overview,agents,incidents,metrics}`. Event and review views reuse the paginated audit and quarantine routes. `POST /v1/demo/run` requires an Admin session and the normal origin check, accepts no scenario payload, and limits starts to one per operator per 45 seconds. It uses the same authenticated gateway and recovery workflow as normal requests. Temporary agent credentials stay in server memory and are omitted from the response. Projection views poll every five seconds. The offline scenario library is explicitly marked as sample data.

The [final report](AGENTLOCK_FINAL_REPORT.md) documents the recorded verification and limitations. [Security measurements](AGENTLOCK_SECURITY_METRICS.json) include the unchanged 20-case author-labeled evaluation, a separate normalized Adaption AI export sample, 19 Phase 4 enforcement scenarios, and Phase 5 recovery results. Phase 5 recorded two successful restorations and eight deliberate failure conditions that correctly failed closed. These are controlled test outcomes. Adaption AI contributed the source security dataset exports, which the team normalized and audited locally. No model training or external service integration occurred, and independent label review was unavailable.

**Team responsibilities:** Syed Faizan — backend and AI security. Mohammed Shahid — frontend. Abdur Rehman — attack simulation and security testing.

AgentLock evaluates proposed AI agent tool calls using a FastAPI gateway and OPA. The Next.js dashboard uses authenticated user sessions. The gateway accepts separately provisioned agent credentials.

## Local authentication setup

1. From `gateway`, install `requirements.txt` in a Python virtual environment and create `.env` from `.env.example` if needed. Preserve existing database settings if you already have a local stack.
2. Set `AUTH_JWT_SECRET` to a unique, cryptographically random secret of at least 32 bytes. Set `AUTH_ALLOWED_ORIGINS=http://localhost:3000` and `AUTH_SECURE_COOKIES=false` for local HTTP. The gateway and dashboard browser URLs must use the same hostname. Use `localhost` on both URLs.
3. Run `docker compose up -d --wait`. The Compose services publish on IPv4 loopback. Use `REDIS_URL=redis://127.0.0.1:6379/0` so Windows hosts connect to the published Redis socket. Once PostgreSQL is healthy, apply the additive migration and provision an administrator from the same directory.

   ```powershell
   python -m migrations.phase_2
   python -m scripts.create_user operator@example.com --role admin
   python -m uvicorn main:app --host 127.0.0.1 --port 8000
   ```

   The user command prompts for the password with terminal echo disabled. Use `--role developer` or `--role viewer` for other accounts. There is no public account registration.
4. From `dashboard`, create `.env.local` from `.env.example` if needed and set `NEXT_PUBLIC_AGENTLOCK_API_URL=http://localhost:8000`. Leave `AGENTLOCK_API_URL` empty for local use or set it to the gateway URL reachable from the Next.js server. Run `npm ci` and `npm run dev`; then sign in at `http://localhost:3000`.

For deployment, use HTTPS on the browser-facing host, `AUTH_SECURE_COOKIES=true`, and exact HTTPS dashboard origins. Serve the dashboard and gateway under the same browser-facing hostname. A reverse proxy can send `/v1/*` to FastAPI and UI paths to Next.js. Keep the backing services private and configure trusted proxy headers so client IP rate limits use the correct peer. Treat signed cookies and one-time agent credentials as secrets in proxy and application logs.

## Roles and API

All authenticated browser POST requests require an exact allowed `Origin` and `X-AgentLock-Request: 1`. Browser clients should include cookies. The browser API sets HttpOnly cookies; responses contain no token strings except one-time agent credential creation.

| Endpoint | Access and contract |
| --- | --- |
| `POST /v1/auth/login` | Accepts `email` and `password`. Returns current user metadata and sets session cookies. |
| `GET /v1/auth/me` | Returns current user metadata for a valid access session. |
| `GET /v1/auth/check` | Returns 204 for a valid access session or current refresh token. Used for server-side dashboard navigation. |
| `POST /v1/auth/refresh` | Rotates the refresh token and issues a new access token. Reusing a rotated token revokes the session. |
| `POST /v1/auth/logout` | Revokes the session and clears cookies. Returns 204. |
| `GET /health`, `GET /ready` | Liveness and readiness. Readiness checks the migrated PostgreSQL schema, Redis, the signing key and five live OPA decisions. It returns 503 when a dependency or policy contract is unavailable. |
| `GET /v1/dashboard/logs` | All human roles can read decision metadata. Admin fields for arguments and review reasons contain redaction markers when present. |
| `GET /v1/dashboard/quarantine` | Admin-only view of PostgreSQL pending rows. Use `limit` (default 50, max 200) and `before_id` from `next_before_id` to page. `total` is the number of returned entries. |
| `POST /v1/dashboard/approve/{request_id}`, `POST /v1/dashboard/reject/{request_id}` | Admin only. The body contains `reason`; the authenticated user's ID becomes the reviewer ID. |
| `POST /v1/agents` | Admin only. Accepts `name` and optional `role` of `developer` (default) or `viewer`. Save the returned `credential` in a secret store when it is issued. |
| `POST /v1/agents/{agent_id}/revoke` | Admin only. Disables the agent and revokes its credential. Returns 204. |
| `POST /v1/gateway/execute` | Registered agent only. Send its credential as `Authorization: Bearer <credential>`. The body contains `request_id`, `tool_name`, and optional `arguments` and `context`. ALLOW can execute a registered synthetic mock through this route. Each request ID is single-use. |

User access tokens expire after five minutes. Refresh tokens rotate within an eight-hour absolute session lifetime. Login permits up to 30 attempts per IP and 10 per normalized email per minute; refresh permits up to 30 per IP per minute. Missing or invalid credentials return 401, insufficient permissions return 403, and rate limiting returns 429. Current role and enabled status are checked against the database.

OPA permits developer agents to propose `read_file`, `list_files`, and `search`. Risk may still block or quarantine these proposals. Viewer agents are authenticated but receive BLOCK decisions. Human users do not call the agent execution route with their dashboard session.

PostgreSQL commits the audit row and pending state together. Approval and rejection lock that row and remove it from the pending view in the same transaction. Redis still supports authentication throttling. Legacy Redis queue keys and historical SQL rows are preserved. The gateway uses a versioned OPA response and fails closed on stale or unavailable policy. After a policy edit, run `docker compose exec -T opa /opa check --strict /policy`, reload with `docker compose restart opa`, and verify `/ready`.

For a trusted localhost HTTPS setup, run `python -m scripts.verify_local operator@example.com --url https://localhost:3443 --origin https://localhost:3443 --ca-file <local-certificate.pem>` from `gateway`. Enter the administrator password at the hidden prompt. The command creates synthetic audit rows, verifies decisions and both review actions, revokes the test agents and signs out. It performs no tool execution.

See the [Phase 2.5 report](PHASE_2_5_REPORT.md) and [Phase 2 report](PHASE_2_REPORT.md) for deployment and migration evidence. The [repository audit](AGENTLOCK_AUDIT.md) provides the baseline.

## Phase 3 threat analysis

From `gateway`, run `python -m migrations.phase_3` after the Phase 2 migration. Check Rego with `docker compose exec -T opa /opa check --strict /policy`, restart OPA to load `authorization-first-v2`, then restart FastAPI and check `/ready`. An earlier OPA contract fails closed.

Authenticated proposals can optionally include `context.user_task`, `retrieved_content`, `tool_metadata`, `resource` and `destination`. All supplied context is untrusted. The server supplies identity, role and bounded recent outcomes. Responses include `analysis` and `policy_version`; authorized dashboard logs include sanitized `security_event` data on new rows.

Run `python -m scripts.audit_phase3_datasets` and `python -m scripts.evaluate_phase3` from `gateway` to reproduce the audit and baseline comparison. See [Phase 3 findings](PHASE_3_REPORT.md) and [machine-readable results](PHASE_3_EVALUATION.json).

## Phase 4 controlled tool execution

Apply `python -m migrations.phase_4` after Phase 3 and restart FastAPI. Keep OPA on `authorization-first-v2` and verify `/ready`. The only execution entry point is the authenticated gateway route. The registry supports `read_file` for `reports/quarterly.txt` and `reports/inventory.txt`, plus `list_files` and `search` within `reports`. Search takes the synthetic query key `quarterly` or `inventory`. The only permitted destination is `local`.

An ALLOW proposal must create a durable claim and pass a final agent, plan and policy check before the in-memory handler starts. Inspect `execution.state` and `result` for the outcome. A failed or interrupted claim cannot be replayed using the same ID. Approval revalidates the saved synthetic plan and records a terminal decision; it never resumes execution from a redacted proposal. A separate new proposal must pass the normal gate.

Run the live-service integration suite from `gateway` to regenerate the measured results in [PHASE_4_EVALUATION.json](PHASE_4_EVALUATION.json).

```powershell
$env:AGENTLOCK_RUN_DB_TESTS='1'
$env:AGENTLOCK_PHASE4_METRICS='1'
python -B -m unittest discover -s tests -v
```

See [Phase 4](PHASE_4_REPORT.md) and the [simulator API contract](gateway/API_INTEGRATION.md#phase-4-controlled-mock-execution).

## Phase 5 controlled containment and recovery

From `gateway`, run `python -m migrations.phase_5` after Phase 4, restart the gateway, and verify `/ready`. OPA remains on `authorization-first-v2`. Enroll registered Developer agents through the Admin workflow API. The submitted order defines a synthetic dependency chain. A verified high-risk BLOCK isolates the source and its downstream members. A successful synthetic execution on an enrolled agent advances workflow state and saves a signed checkpoint.

The source gets one automatic recovery attempt. A successful restore reactivates the agent after the stored checkpoint and current policy are verified. Dependents remain quarantined pending Admin intervention. A new authenticated request ID is required for resumed work. Credential revocation and lifecycle state are separate controls. See the [dashboard and simulator contract](gateway/API_INTEGRATION.md#phase-5-lifecycle-and-recovery) and [measured results](PHASE_5_REPORT.md).
hackathon project 

## Final prototype

See [the final project report](FINAL_PROJECT_REPORT.md) for the complete setup checklist, verification results, limitations and five-minute judge guide. A new database requires migrations phase_2, phase_3, phase_4, phase_5 and phase_9 in that order. The optional authenticated Arena second opinions use AGENTLOCK_AI_ADVISORY=true in the gateway environment. They review redacted observations after deterministic verification and before OPA. The gateway ignores the advisory for authorization. Advisory mode is disabled by default.

Copy the exact Adaption exports into gateway/datasets/raw or gateway/datasets/imported to display them in the authenticated inventory. From gateway, run `python -m scripts.evaluate_adaption_exports --output ../FINAL_ADAPTION_EVALUATION.json --write-local-splits` to evaluate the explicit compatible labels and write ignored local split files. Candidate holdout assignment groups matching normalized prompts across exports. Raw data stays local and out of inference. A source-only checkout requires a local copy of the original exports. The final report describes the completed local validation and the limited generated-reference evaluation.

## Local dataset intelligence

From gateway run python -m scripts.build_dataset_knowledge after importing the five originals. Review the ignored candidate file with Abdur. Enable AGENTLOCK_AI_ADVISORY=true and AGENTLOCK_AI_REFERENCES=true to add local, non-authoritative reference cards to the existing advisories. See [Dataset Intelligence Report](DATASET_INTELLIGENCE_REPORT.md).

## Windows demonstration and backend freeze

After setup and migrations, run from gateway: python -m scripts.start_demo --local-http --gateway-port 18084 --dashboard-port 13004 --advisory --build-references. Then run python -m scripts.demo_readiness --gateway http://localhost:18084 --adaption --references and open http://localhost:13004/overview. Existing HTTPS deployments can use the verifier with --ca-file and their local HTTPS URL. See [Phase 21](PHASE_21_REPORT.md) for measured latency, security verification, and startup details.

## Submission release candidate

See [Final acceptance](FINAL_ACCEPTANCE_REPORT.md) and [the startup guide](DEMO_STARTUP_GUIDE.md) for current evidence and Windows commands. The candidate uses the previously integrated Shahid design and live API contract. Faizan owns backend and AI security, Shahid owns the frontend, and Abdur owns attack simulation and independent security testing. Later teammate deliverables are still pending. The synthetic demo is limited to scoped mock tool handlers, and optional Adaption advisories cannot authorize a denied action. Raw exports remain local. No model training has occurred.

## Public walkthrough

Open the landing page at /landing for Shahid's project walkthrough. The login stays at /. See [known limitations](KNOWN_LIMITATIONS.md) and [release integration inventory](FINAL_INTEGRATION_INVENTORY.md).
