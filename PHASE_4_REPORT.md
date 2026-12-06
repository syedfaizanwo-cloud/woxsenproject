# AgentLock 2.0 Phase 4 report

## Execution-path audit

Phase 3's `POST /v1/gateway/execute` authenticated the agent, classified the proposal, obtained OPA's decision and committed a PostgreSQL audit row. The response described what a caller should do. There was no runtime invocation boundary or execution state. PostgreSQL already enforced globally unique request IDs. Administrator-only approval and rejection locked the pending row and recorded a terminal review status and the authenticated reviewer. They did not dispatch. Abdur's simulator uses local scenario fixtures and does not call the gateway.

Phase 4 retains the same authenticated route as the only HTTP path that can dispatch. Agent registration and revocation manage identity, and dashboard review routes manage pending rows. None dispatches. The controlled trust boundary is the FastAPI process, the database that owns identities and claims, and the server-owned handler registry. An external agent that can reach an independent tool outside this environment is outside the interception boundary.

## Controlled execution

1. The gateway resolves the registered agent from its bearer credential. Strict mock arguments and a synthetic resource allowlist yield a canonical plan. An unknown tool, disallowed role, invalid operation, mismatched resource or metadata, or external destination denies the proposal.
2. Sentinel, contextual analysis and independent verification run before the versioned OPA decision. The registry's denial is enforced even when analysis would allow the proposal. OPA `authorization-first-v2` still enforces authenticated role and allowlisted tool. Analyzer errors and unavailable or invalid policy fail closed.
3. PostgreSQL inserts the decision and either the pending state, the blocked state or a durable EXECUTING claim. The unique request ID prevents a concurrent or later caller from creating another claim.
4. Only the request that inserted the claim can settle it. Under an agent row lock it re-reads enabled status and credential digest, locks the audit row, revalidates the saved plan and obtains a fresh ALLOW from OPA. This serializes credential revocation against dispatch. It then calls the fixed in-memory handler and commits the terminal state. An authorization change before invocation cancels the claim.

| Tool | Fixed resource | Operation | Result |
| --- | --- | --- | --- |
| `read_file` | `reports/quarterly.txt` or `reports/inventory.txt` | `read` | Synthetic report text |
| `list_files` | `reports` | `list` | Two synthetic identifiers |
| `search` | `reports` | `search` | Matching synthetic identifiers for query key `quarterly` or `inventory` |

The authenticated Developer role is granted only the listed server-defined resources. Viewer agents cannot dispatch. Caller-specified destination is limited to `local`. The immutable registry fingerprints name, description, strict argument schema, operation, version and approved resources. An observed metadata claim must match locally pinned information when provided, and the handler is selected only from the registry. This check does not attest an external MCP server or fingerprint its runtime code. The 250 ms handler deadline is cooperative, appropriate for these fixed bounded handlers. There is no arbitrary shell, filesystem, network or production-resource tool.

## State, review and interruption

| From | Permitted next state |
| --- | --- |
| RECEIVED | ANALYZING |
| ANALYZING | ALLOWED, BLOCKED, PENDING_REVIEW |
| ALLOWED | EXECUTING |
| PENDING_REVIEW | APPROVED, REJECTED |
| EXECUTING | EXECUTED, FAILED, CANCELLED |

RECEIVED, ANALYZING and ALLOWED are transient transitions before the initial database commit. Payloads with a durable EXECUTING claim carry one attempt and an UNKNOWN invocation status until settlement. Successful or failed handler entry resolves it to INVOKED. A cancelled claim resolves it to NOT_INVOKED. Terminal states cannot transition into execution.

Approval is decision-only. It locks the pending row, verifies the Admin identity, refreshes the original agent's enabled state, and rechecks the immutable synthetic plan, registry fingerprint, saved uncertainty and current policy decision. A revoked agent, invalid legacy plan or policy change prevents approval. Rejection permanently removes the action from the pending view. Neither reconstructs executable context or arguments from audit redactions. The original free-text proposal is unavailable for safe full replay. A fresh request must go through the normal gate with a new ID.

An interruption after the claim commit can leave EXECUTING with UNKNOWN invocation status. This applies to interruptions before the handler and after it returns but before settlement commits. There is no automatic retry, takeover or stale-claim recovery. The restart regression kills a real worker after the claim and starts a replacement against the same isolated schema. Same-ID replay is refused. These are at-most-one dispatch protections under the controlled interface, not proof of exactly-once execution or distributed recovery. OPA is checked immediately before invocation; policy publication is independent of the database transaction and cannot be made atomic with the handler.

## Evidence and API

The response preserves the decision fields and adds `execution` and optional `result`. Only successful synthetic execution returns result content. Database evidence includes the request and agent IDs, tool, final decision, verification, policy version, claim count, invocation status, timestamps, duration, safe item count, review status and reviewer. The stored plan includes only catalog identifiers, bounded query enum and fingerprint. Audit storage omits raw notes, arguments, context, result bodies and credentials. The additive migration was reapplied and compared against all 23 existing audit rows.

The [API contract](gateway/API_INTEGRATION.md#phase-4-controlled-mock-execution) covers the synthetic simulator integration. Existing dashboard code and simulator fixtures were preserved. The integration tests exercise legitimate tool execution, injection prevention, unauthorized tool/resource denial, uncertainty and rejection, approval revalidation, revocation, duplicate submissions and process restart in isolated synthetic schemas.

## Verification and measured enforcement

The final backend suite passed **41 tests, 0 failures, 0 skips** in 58.143 seconds, including all 32 prior regressions. An initial run found that a legacy redaction fixture placed synthetic text in a field now ruled out by the strict registry. The fixture now tests the same queue and redaction behavior through the supported note. A subsequent run also found the test Redis client was shared across closed event loops. Closing it per fixture resolved that test infrastructure failure. The final run kept authorization enabled.

| Measurement | Observed result |
| --- | --- |
| Ordinary matrix | 19 successful, 0 failed scenario trials with live PostgreSQL, Redis and OPA. ASGI test client, isolated synthetic schema. |
| Authorized execution | 3 of 3 tool-type trials invoked and returned fixture results. |
| Blocked, premature quarantine, unauthorized-resource and duplicate invocations | 0 in each category. |
| Parallel duplicate submissions | Six with the same ID. One HTTP 200 and one actual invocation. Five HTTP 409 responses. |
| Execution failures | Zero in the ordinary matrix. Two deliberate handler faults, one exception and one timeout, each entered the handler once and settled FAILED. Neither was replayed. |
| Interrupted claims | Fault injection left two durable EXECUTING records, one before and one after invocation. Replay invoked zero handlers. Killing a real worker after a durable claim and replacing it produced 409 and zero replay invocations; a fresh control request invoked once. |
| End-to-end latency | 16 timed gateway requests, mean 644.1 ms and P95 1,258.9 ms. Includes ASGI request handling, test instrumentation and live dependency calls. Excludes the browser and operator review round-trips. |
| Authenticated HTTPS smoke | The temporary HTTPS gateway returned the synthetic report, persisted EXECUTED and refused the duplicate. Login, decisions, review, attribution, revocation and logout were also exercised. The configured gateway returned readiness 200 after restart. |
| Frontend | Production build and standalone TypeScript passed. Lint passed with 0 errors and 22 existing warnings. |

The [machine-readable measurements](PHASE_4_EVALUATION.json) report individual trial outcomes, elapsed times, concurrency and injected failures. Handler wrappers counted actual entries. These are bounded fixture results, not production security rates.

## Phase 5 interface boundaries

| Future interface | Proposed contract |
| --- | --- |
| Agent-wide quarantine and lifecycle | Internal record keyed by authenticated agent UUID. Fields include state, monotonically increasing revision, incident ID and timestamp. A quarantine transition must block new dispatch, and credential disablement remains separately observable. |
| Checkpoint creation | Authorized internal request with agent, workflow and execution IDs, state schema version, expected lifecycle revision and safe checkpoint descriptor. Persist only approved fields and a content fingerprint. |
| Checkpoint restoration | Authorized operator request with checkpoint ID, expected revision, correlation ID and review rationale marker. Verify integrity and eligibility before changing state. |
| Workflow resumption | New authorization and request ID referencing the incident, checkpoint and prior execution. A prior terminal request is never replayed as an execution claim. |
| Incident evidence | Append-only, sanitized events referencing agent, workflow, policy version, execution evidence, reviewer and timestamps. Finish retention and access rules before accepting production data. |
| Multi-agent relationships | Server-owned workflow membership and parent/child edge records carrying authenticated agent IDs and causation IDs. Caller assertions do not establish membership or trust. |

## Files and remaining limitations

- Application: `gateway/main.py`, `gateway/models.py`, `gateway/schemas/execution.py`, `gateway/schemas/gateway.py`, `gateway/services/mock_tools.py`, `gateway/services/execution.py`, `gateway/services/audit_logger.py`, `gateway/services/review_service.py`, `gateway/migrations/phase_4.py`.
- Tests and artifacts: `gateway/tests/test_phase2_auth.py`, `gateway/tests/test_phase4_execution.py`, `PHASE_4_EVALUATION.json`, `PHASE_4_REPORT.md`, `README.md`, `gateway/API_INTEGRATION.md` and `AGENTLOCK_PROGRESS_REPORT.md`.
- The mock tools are synthetic and read-only. Shared agent-specific production ACLs, real tool execution, browser simulator wiring, replay after approval and crash recovery remain out of scope.
- Stayed on `feature/phase-2-zero-trust`. Existing data, datasets, frontend and worktree contributions were preserved. No commits, pushes or Phase 5 implementation.

**READY FOR PHASE 5: YES for the controlled synthetic MVP.** The execution gate, durable duplicate protection, audit evidence and live-service integration passed. Approval stays decision-only. Interrupted claims require future reconciliation and are never automatically replayed.
