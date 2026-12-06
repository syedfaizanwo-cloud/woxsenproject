# AgentLock 2.0 repository audit

Audit date 2026-12-05. Phase 1 only.

**Follow-up:** This document preserves the Phase 1 baseline. Phase 2 added authentication, trusted identities, authorization-first policy source, an additive migration, and authenticated dashboard navigation. The [consolidated progress report](AGENTLOCK_PROGRESS_REPORT.md) distinguishes source and isolated test results from the currently running stack. The follow-up reproduced the original JSONL counts, 1,163 schema-valid recovered scenarios, and analyzer agreement of 163 decisions and 141 categories.

## Executive assessment

AgentLock has a buildable dashboard, a decision API backed by OPA and PostgreSQL, a Redis review queue, and a standalone contextual analyzer. The dashboard and gateway are disconnected. The immediate MVP priorities are server-side identity and authorization, reliable review state, and one visibly live decision-to-review flow. Keep the demo on a local or private network with synthetic inputs and a mock tool target.

The 12 contextual analyzer unit tests passed. On the recovered structured corpus, the same analyzer matched 163 of 1,163 expected decisions (14.0%) and 141 of 1,163 expected categories (12.1%). These results measure agreement with recovered labels. The live gateway uses a different scorer, and the recovered labels have limited evidence of independent adjudication.

## Repository and scope

- Active branch `feature/ai-security-analyzer` at `e6217c5`, with no upstream shown. Local `main` and its locally recorded `origin/main` were at the same commit. Configured origin is `https://github.com/syedfaizanwo-cloud/woxsenproject.git`. Remote freshness was outside the local Git check.
- The initial tree had no tracked edits and contained eight untracked recovery paths reported by Git: `gateway/Faizan/` (containing a zero-byte file), three recovered raw exports, the narrative and reports directories, `gateway/schemas/__init__.py`, and the recovery normalizer. The local virtualenv, environment file, caches, and normalized data were ignored.
- Scope covered the application tree, page and component behavior, API routes, services, policy, schemas, infrastructure and package configuration, handoff docs, tests, scripts and dataset inventory. Dependencies and generated directories were checked as runtime artifacts.

## Architecture and data flow

1. Next.js App Router renders the landing page and dashboard layout. The landing page uses fixed demo credential checks and a sessionStorage flag. AuthGuard reads the flag. Sidebar, theme provider, startup intro, loader, and pipeline UI provide navigation and presentation. The generic API client reads `NEXT_PUBLIC_AGENTLOCK_API_URL`; page code has no consumers of that client.
2. FastAPI receives a proposed action at `POST /v1/gateway/execute` with a request ID, agent ID, role, tool name and arguments. The endpoint calls `services/risk_analyzer.py` and submits role, tool name and score to OPA. The endpoint returns a decision for a caller to enforce.
3. OPA blocks scores at or above 0.75, quarantines scores at or above 0.45, then checks role and tool at lower scores. Viewer calls are blocked at low risk. Admin has broad low-risk allowance. Developer has a three-tool allowlist. Invalid or unavailable policy results fail closed.
4. For quarantine, the gateway queues the submitted payload in Redis before committing the decision and pending review status to PostgreSQL. Logs come from PostgreSQL; the queue endpoint reads Redis. Approval and rejection lock the audit row, commit a terminal review state, then attempt Redis cleanup. Approval reports `NOT_EXECUTED`.
5. Separately, the contextual analyzer takes a structured scenario and examines external content, tool arguments, MCP metadata, and optional authorization. Raw datasets feed offline normalizers and schema validation. This analyzer has no registered API route and no call from the enforcement path.

## Feature and integration inventory

| Area | Status and evidence |
| --- | --- |
| Landing and dashboard shell | Demo login, navigation, themes, loading and pipeline presentation are implemented. Server session and identity integration are missing. |
| Overview, monitoring, threats | Deterministic counters, timelines, filters and details use bundled fixtures. Live event and metrics reads are missing. |
| Agents | Sample registry, filters and details are present. Registration, agent identity, persistent lifecycle status and isolation are missing. |
| Review | Browser controls update local state. Backend queue, approval and rejection exist independently. Dashboard wiring, trusted reviewer identity and reconciliation are missing. |
| Simulator | Local fixture-driven decision playback and report export are present. The simulator sends no proposals to the gateway. |
| Reports and settings | Reports export bundled data. Settings use browser preferences and demo environment selections. Persisted policy and live reports are missing. |
| Gateway and OPA | Route and response contract exist, policy compiles and live decision lookup works. Runtime enforcement requires a trusted caller and an executor or adapter. |
| Audit storage and recovery | Existing PostgreSQL has review fields and live list reads succeeded. Bootstrap SQL is stale. Redis queue reads succeeded. Agent isolation, restoration, approval replay and automatic reconciliation are missing. |
| Analyzer and evaluations | Standalone heuristic analyzer, unit tests, raw exports and normalization tools exist. Runtime wiring, a repeatable scorecard and a reviewed evaluation split are missing. |

## Prioritized security and reliability findings

| Severity | Finding and evidence | Recommended fix | Effort |
| --- | --- | --- | --- |
| Critical | `gateway/main.py` registers operational routes without authentication or authorization. `schemas/gateway.py` trusts caller-supplied role and agent ID, and `schemas/review.py` trusts a submitted reviewer ID. CORS only governs browsers. Approval changes review state and currently performs no tool action. | Bind identity and role server-side, enforce agent versus operator permissions and ownership, and derive the reviewer from the session. Remove the fixed client login from the live path. | 4–5 person-hours |
| High | Raw arguments are stored and returned by audit and quarantine endpoints. Redis and OPA listen on published interfaces with no service authentication configured in Compose, and PostgreSQL is published too. | Minimize and redact payloads before persistence, use filtered response schemas, restrict service ports to loopback or a private network, and cap requests. | 2–3 person-hours |
| High | The runtime regex scorer uses fixed 0.05/0.60/0.90 buckets and only sees a stringified tool and arguments. It lacks external context and provenance. Two analyzers apply different categories and outputs. | Define a single decision contract, map contextual signals into OPA using verified metadata, preserve conservative policy defaults, and restrict demo claims to measured coverage. | 4–5 person-hours |
| High | The standalone analyzer uses phrase/regex matches, strongest-signal scoring and fixed thresholds. It accepts optional caller-provided trust, desired permissions and MCP reference hashes at the scenario boundary. Missing metadata can fall back to benign scoring. | Obtain authorization and trust from the server, check MCP metadata against a pinned registry, handle missing required metadata explicitly, and measure errors on reviewed labels. | Included in analyzer work for the demo. Registry beyond demo. |
| High | Risk is evaluated before role/tool authorization in `rules.rego`, so a prohibited call can enter review. Admin has a broad low-risk allow rule. OPA gets no resource or destination context. | Evaluate hard authorization constraints first and use explicit per-role/tool allowlists. Future release must recheck authorization and current policy. | 1–2 person-hours |
| High | Redis queue insert and SQL audit are independent. SQL failures or duplicate conflicts can leave stale queue items. Approval commits SQL before Redis cleanup, and there is no consumer for `PENDING_RECONCILIATION`. Redis list reads and cleanup scan the entire queue, and the dedup set grows without expiration. | Use PostgreSQL pending rows as the authoritative review queue for the MVP. Retain Redis as an optional projection with reconciliation and bound its growth. | 3–4 person-hours |
| High | `gateway/init.sql` omits required review columns and their index, which the ORM selects and inserts. Existing live DB has those fields, masking clean-install failure. | Add an idempotent forward migration and verify both a fresh database and the existing schema, preserving data. | 1–2 person-hours |
| High | No mandatory enforcement adapter exists. Quarantine is per-request, with no agent-wide suspension or restoration. Approval is a recorded decision. | Demonstrate enforcement against one deterministic mock tool with explicit decision handling. Keep agent-wide recovery and real tool replay out of the first demo. | 2–3 person-hours |
| Medium | `/health` reports literal liveness. CORS is hardcoded to one development origin; example risk thresholds and app settings are not wired into the relevant code. Async routes make synchronous DB calls. | Add readiness checks and environment-backed settings. Document Python/Node versions, configuration keys and service health. Move blocking DB operations out of the event loop as throughput demands. | 2–3 person-hours |
| Medium | Backend packages are unpinned. Frontend lockfile installs with ESLint peer warnings, and lint fails. There is no frontend test script or automated end-to-end gate. | Pin a tested dependency set, fix the four lint errors, add a smoke gate and run dependency advisory checks before deployment. | 2–3 person-hours |
| Medium | Data conversion and unit testing are decoupled. Recovered normalized output is ignored, narrative rows lack structured labels, and the validator default points at a missing raw file. | Use an explicit input, retain provenance and schema checks, and build a curated held-out scorecard. | 3–4 person-hours |
| Low | The root README is a placeholder. Integration docs are split and include historical limitations. Dashboard has 22 lint warnings. | Add a single reproducible demo runbook and clean touched code. | 1–2 person-hours |

Effort estimates overlap and are planning ranges. They assume reuse of the current UI, routes, policy, and fixtures.

## Dataset and evaluation audit

Read-only scan parsed every JSONL file without dumping record contents. Counts exclude blank lines. No malformed JSON or exact duplicate objects within individual nonempty files were found. Cross-file overlap and near-duplicates were outside this scan.

| Source | Records |
| --- | ---: |
| `agent_tool_security_eval.jsonl` | 2,500 |
| `agentlock_security_evals.jsonl` | 1,633 |
| `agentlock_hard_edge_cases_adaption.jsonl` | 60 |
| `agent_security_analyzer.jsonl` | 984 |
| `agent_security_scenarios.jsonl` | 750 |
| `mcp_tool_security_instruct.jsonl` | 750 |
| Five `multi_agent_*.jsonl` files | 0 each |
| `sample_dataset.jsonl` | 3 |

All three sample records and all 1,163 existing recovered structured records validated directly against `DatasetRecord`. The remaining raw formats require normalization. The existing recovery summary records 2,484 inputs, 1,163 structured outputs, 732 narrative outputs and 589 rejected rows. The narrative and metadata sidecar files independently counted 732 and 1,163 records. The recovered script keeps dataset-supplied authorization in a sidecar and derives expected decisions from score thresholds. The original normalizer parses configured exports and harmonizes category and score formats. The validator checks structured fields and label consistency and writes derivative files. No runtime Adaption AI connector or existing executable metrics runner was found.

In a read-only pass over the existing recovered structured set, the analyzer returned ALLOW for 977 of 1,050 rows labeled with a non-benign category. This is category-to-action evidence and includes rows whose expected decision may itself be ALLOW. The corpus is imbalanced and excludes narrative and rejected rows. Measure precision, recall and decision confusion on a separately reviewed set before making detection-rate claims.

## Actual execution and verification

| Check | Observed result |
| --- | --- |
| `python -B -m unittest discover -s tests -v` from `gateway` | 12 passed in 0.018 s. Tests cover five threat categories, benign calls and supplied authorization constraints. |
| `python -m pip check` | No broken installed requirements. |
| `docker compose config --quiet` and `docker compose ps` | Configuration validated. Docker server 29.8.0. PostgreSQL 16 and Redis 7 were healthy, OPA 1.4.2 was running. |
| FastAPI TestClient | `/`, `/health`, `/openapi.json`, the paginated logs GET and quarantine GET returned 200. Only status codes and route names were collected. Live database introspection found all four review columns. |
| `docker compose exec -T opa /opa check --strict /policy` and API lookups | Strict check passed. For a developer read, scores 0.05, 0.60 and 0.90 yielded ALLOW, QUARANTINE and BLOCK respectively. |
| `npm.cmd ci --ignore-scripts --no-audit --no-fund --fetch-retries=0` | Installed 358 packages; ESLint plugin peer-range warnings. Node 24.21.0, npm 11.19.0. |
| `npm.cmd run lint` | Initially blocked by missing dependencies. After install, 4 errors and 22 warnings. Errors affect AuthGuard, ThemeProvider, Settings and Threats. |
| `npm.cmd run build` | Initially blocked by missing dependencies. After install, production build and TypeScript passed with exit 0. Next.js prerendered the listed routes. |

Live gateway and reviewer POST workflows, fresh-database bootstrap, browser interactions, and dependency advisory scans were outside the executed checks. The audit used existing service data read-only. Conversion scripts were reviewed without regenerating their existing outputs. No standalone OPA executable was available on PATH; the strict policy check used Compose. No frontend test command is declared.

## 12–18 hour implementation roadmap

| Track | First 0–6 hours | Hours 6–12 | Hours 12–18 if available |
| --- | --- | --- | --- |
| Member 1 — gateway and infrastructure | Server-side identities and permissions, private service bindings, schema migration. | PostgreSQL-authoritative review queue, redacted reads, reject unauthorized calls before review. | Dependency pinning, readiness and failure recovery checks. |
| Member 2 — dashboard | Fix lint, wire authenticated API helper and logs/review screens. | Add accurate loading, errors, empty states and refresh; expose live versus fixture mode. | Wire overview summaries and polish demo flows. |
| Member 3 — analyzer and demo | Curate labeled synthetic fixtures and define one mock tool with a decision gate. | Integrate contextual signals, check offline agreement on reviewed cases and wire simulator to submit proposals. | Run isolated integration and failure cases; practice demo using a reproducible runbook. |

Agree on the request/response contract in the first hour. MVP acceptance requires a clean setup, an authenticated operator, a synthetic ALLOW reaching the mock tool, a BLOCK stopping before the mock tool, and a QUARANTINE appearing in the live queue. Approval and rejection must record the verified reviewer, persist the final state and remove the item from the pending list. The demo should explicitly show whether approval triggers execution. Defer real tool replay, tenant onboarding, agent-wide recovery and hosted Adaption AI integration until this path is verified.
