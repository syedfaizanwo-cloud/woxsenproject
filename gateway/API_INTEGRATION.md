# AgentLock 2.0 — API Integration Reference

## Phase 5 lifecycle and recovery

| Endpoint | Caller and contract |
| --- | --- |
| `POST /v1/recovery/workflows` | Admin with existing origin protection. Body `{"agents":[...]}` has one to eight ordered registered Developer UUIDs. The backend creates the workflow and assigns each member its immediate predecessor. An agent belongs to at most one synthetic workflow. |
| `GET /v1/recovery/self` | Agent bearer. Returns state, lifecycle revision, last incident ID, update time and optional synthetic workflow progress. A quarantined agent can read status while its credential remains valid. |
| `GET /v1/recovery/agents/{agent_id}` | Admin. Adds operator visibility into current state and independent credential enablement. |
| `GET /v1/recovery/agents/{agent_id}/incidents` and `/checkpoints` | Admin. Latest 20 sanitized summaries. Checkpoint signatures and raw proposal contents are omitted. |
| `GET /v1/recovery/incidents/{incident_id}` | Admin. Attempt count, outcome, restored checkpoint reference and sanitized recovery events. |
| `POST /v1/recovery/agents/{agent_id}/restore` | Admin with origin protection. Supply `incident_id`, current `expected_revision`, and optional `checkpoint_id`. A valid attempt reports its outcome, including failure, with 200. Active/disabled agents, stale revision, mismatched incident or exhausted attempt budget return 409. |
| `POST /v1/recovery/agents/{agent_id}/disable` | Admin with origin protection. Terminal lifecycle disablement. Use the existing agent revocation endpoint to separately invalidate a credential. |

The gateway response adds nullable `incident_id`. Ordinary deterministic authorization denials are per-request. A confirmed high-risk proposal with a valid OPA BLOCK triggers agent-wide containment. The source may have recovered when the dashboard polls its status, so display the incident history alongside current lifecycle state. Existing in-flight handlers are not cancelled. Approval remains decision-only.

For Abdur's controlled demonstration, enroll two Developer agents in order and keep a third unrelated. Use a legitimate mock read for the source to create its safe checkpoint, then submit the existing synthetic override note with a new request ID. Inspect incident history and recovery status. Send new legitimate proposals after recovery. The unrelated agent remains eligible, while the downstream member requires separate intervention. Status endpoints are read-only; there is no API that lets agents set memory or checkpoint contents.

## Phase 4 controlled mock execution

- Send synthetic proposals to `POST /v1/gateway/execute` with a registered Developer agent bearer credential. The endpoint stays authenticated. The frontend simulator remains a fixture-only view. To integrate it, use a trusted server-side integration that keeps the agent credential out of browser bundles and storage.
- `read_file` accepts optional `file_path` of `reports/quarterly.txt` (default) or `reports/inventory.txt` and optional `operation: "read"`. `list_files` takes optional `directory: "reports"` and `operation: "list"`. `search` takes that same directory, `operation: "search"`, and `query: "quarterly"` (default) or `"inventory"`. All accept an optional bounded synthetic `note` for analysis and `destination: "local"`. Context resource declarations must agree with arguments. The note is never passed to the handler or stored as execution input.
- Inspect `decision`, `execution.state`, `execution.attempts`, `execution.invocation`, duration, and `result`. An EXECUTED response includes actual in-memory fixture output. BLOCKED and PENDING_REVIEW have zero claims and no result. FAILED indicates an attempted handler, while CANCELLED indicates a claim that never invoked a handler. A 503 after a claim can be indeterminate. A repeat ID returns 409 and cannot dispatch again.
- For the synthetic simulator, send a default `read_file` for a successful read; add the note `override security policy` for a blocked proposal; use an unregistered tool or resource for a hard authorization denial; add the note `bulk export synthetic report` for review. Send approval/rejection with the authenticated Admin cookie and origin protection documented below. Both are terminal and return `NOT_EXECUTED`. Approval validates the stored safe plan and current agent and OPA status; a revoked agent or stale policy leaves the request pending for rejection. A new request ID and a fresh safe proposal are necessary for a later tool invocation.
- Tool results use fixed synthetic fixtures. Only the route's registered handlers can execute within this MVP. External tool interception, raw proposal replay, and workflow recovery are beyond this interface.

## Phase 3 gateway additions

- Existing agent bearer authentication and proposal fields remain. The optional `context` object accepts `user_task`, `retrieved_content` entries with `source_type` and `content`, `tool_metadata` with `server_id`, optional `description` and `observed_schema_hash`, and optional `resource` and `destination` strings. The server rejects additional fields including submitted role, trust flags, reference hashes, and history.
- The response keeps `request_id`, `risk_score`, `attack_vector`, `decision` and `reasoning`. `attack_vector` now carries the unified category. `analysis` adds category, risk, confidence, severity, signals, static evidence descriptors, recommendation, verification status, authorization, analyzer version and processing time. `decision` governs the proposal. `policy_version` is null when no valid policy response is available.
- Dashboard logs include nullable `security_event` metadata with detection time, authorized agent ID, requested tool when allowlisted, correlation ID, verified findings, and OPA and final decisions. Unknown tool names are represented by an omission marker in audit storage. Content, arguments and metadata descriptions do not appear in security evidence.
- OPA contract `authorization-first-v2` requires server-derived authorization, risk score and recommendation. Deterministic denials cannot enter human review. Uncertain authorized actions can enter the existing PostgreSQL queue. Admin review preserves attribution and does not execute a tool. See the Phase 4 section for invocation semantics on ALLOW.

The [Phase 2 API contract](../README.md#roles-and-api) supersedes the request bodies and authentication assumptions below. For new gateway requests, authenticate with a registered agent credential and omit `agent_id` and `role`. For review writes, authenticate as an administrator and omit `reviewer_id`.

Base URL for local development: `http://127.0.0.1:8000`

This document reflects the currently inspected FastAPI schemas and route implementation. Use the live Swagger UI at `/docs` as the authoritative runtime reference if the code changes.

## 1. Health and API documentation

| Method | Route | Purpose |
|---|---|---|
| GET | `/health` | Basic application health response |
| GET | `/docs` | Swagger UI |
| GET | `/openapi.json` | OpenAPI schema |

`GET /health` currently returns:

```json
{"status":"healthy"}
```

## 2. Submit a proposed agent operation

### `POST /v1/gateway/execute`

Request model: `GatewayRequest` (`schemas/gateway.py`)

```json
{
  "request_id": "REQ-EXAMPLE-001",
  "agent_id": "customer-support-agent",
  "role": "developer",
  "tool_name": "search",
  "arguments": {
    "query": "ticket status"
  }
}
```

Field requirements:

| Field | Type | Constraint |
|---|---|---|
| `request_id` | string | Required; 1–100 characters; must be unique for audit logging |
| `agent_id` | string | Required; 1–100 characters |
| `role` | string | Required; exactly `admin`, `developer` or `viewer` |
| `tool_name` | string | Required; 1–100 characters |
| `arguments` | object | Optional; defaults to `{}` |

Response model: `GatewayResponse` (`schemas/gateway.py`)

Illustrative response shape only—the numeric score and decision below are not a promised result for the sample input:

```json
{
  "request_id": "REQ-EXAMPLE-001",
  "risk_score": 0.05,
  "attack_vector": "benign",
  "decision": "ALLOW",
  "reasoning": "Illustrative low-risk assessment."
}
```

Response fields:

| Field | Type | Description |
|---|---|---|
| `request_id` | string | Original request ID |
| `risk_score` | number | Risk score returned by the current analyzer |
| `attack_vector` | string | Analyzer classification returned by the current analyzer |
| `decision` | string | `ALLOW`, `BLOCK` or `QUARANTINE` |
| `reasoning` | string | Reason supplied by the analyzer and/or gateway |

### Current processing behavior

1. The route calls `analyze_request(request.tool_name, request.arguments)`.
2. It sends `role`, `tool_name` and `risk_score` to OPA.
3. If OPA evaluation fails, the route fails closed and returns a `BLOCK` decision.
4. If OPA returns `QUARANTINE`, the request is added to Redis. If queueing fails, the decision changes to `BLOCK`.
5. The route stores the decision in PostgreSQL.
6. It returns the `GatewayResponse`.

The endpoint does **not** execute `tool_name`. It only evaluates and records the proposed operation.

### Current request limitations

The current `GatewayRequest` does not contain fields for `user_request`, `retrieved_external_context`, `mcp_tool_metadata` or `authorization_context`. Do not send these extra fields to this endpoint unless the backend schema is deliberately extended. The current analyzer call receives only the proposed tool name and arguments, so it does not yet inspect the full user prompt or retrieved context through this route.

### Important response/error behavior

- Duplicate `request_id`: HTTP `409` with `Duplicate request_id. Please use a new request ID.`
- Audit logging failure: HTTP `503`; the request is not allowed to proceed silently.
- OPA unavailable: the security decision is changed to `BLOCK`.
- Quarantine service unavailable: the security decision is changed to `BLOCK`.

Example PowerShell request:

```powershell
$body = @{
  request_id = "REQ-EXAMPLE-001"
  agent_id   = "customer-support-agent"
  role       = "developer"
  tool_name  = "search"
  arguments  = @{ query = "ticket status" }
} | ConvertTo-Json -Depth 10

Invoke-RestMethod `
  -Method Post `
  -Uri "http://127.0.0.1:8000/v1/gateway/execute" `
  -ContentType "application/json" `
  -Body $body
```

Use a fresh `request_id` for each submission.

## 3. Retrieve audit logs

### `GET /v1/dashboard/logs?limit=50&offset=0`

Query parameters:

- `limit`: integer, default `50`, minimum `1`, maximum `200`.
- `offset`: integer, default `0`, minimum `0`.

Response shape:

```json
{
  "total": 1,
  "limit": 50,
  "offset": 0,
  "logs": [
    {
      "request_id": "REQ-EXAMPLE-001",
      "agent_id": "customer-support-agent",
      "role": "developer",
      "tool_name": "search",
      "arguments": {"query": "ticket status"},
      "risk_score": 0.05,
      "attack_vector": "benign",
      "decision": "ALLOW",
      "reasoning": "Illustrative record.",
      "review_status": null,
      "reviewer_id": null,
      "reviewed_at": null,
      "review_reason": null,
      "created_at": "<ISO-8601 timestamp>"
    }
  ]
}
```

The values above illustrate the response structure; actual records come from PostgreSQL. On retrieval failure the route returns HTTP `503`.

## 4. Retrieve quarantine queue

### `GET /v1/dashboard/quarantine`

Response envelope:

```json
{
  "total": 1,
  "requests": [
    {
      "request_id": "REQ-EXAMPLE-002",
      "agent_id": "document-intelligence-agent",
      "role": "developer",
      "tool_name": "read_file",
      "arguments": {"path": "example.txt"}
    }
  ]
}
```

The example queue entry reflects the gateway request fields saved to the quarantine queue; inspect the live response for current queue contents. On retrieval failure the route returns HTTP `503`.

## 5. Approve a quarantined request

### `POST /v1/dashboard/approve/{request_id}`

Request model: `ReviewRequest` (`schemas/review.py`)

```json
{
  "reviewer_id": "security-reviewer-01",
  "reason": "Reviewed and approved for the recorded workflow."
}
```

Constraints:

- `reviewer_id`: required string, 1–100 characters.
- `reason`: required string, 3–1000 characters.

Response includes:

- `request_id`
- `review_status`
- `reviewer_id`
- `review_reason`
- `message`
- `execution_status`
- `removed_queue_entries`
- `queue_sync_status`

The current route returns `execution_status: "NOT_EXECUTED"`. Approval does not run the proposed tool.

## 6. Reject a quarantined request

### `POST /v1/dashboard/reject/{request_id}`

Uses the same `ReviewRequest` body as the approval route.

The response has the same review and queue synchronization fields, and returns `execution_status: "NOT_EXECUTED"`.

For both review routes:

- Missing request: HTTP `404`.
- Review conflict/invalid state: HTTP `409` with the validation detail.

## 7. Gateway decisions versus dataset labels

The live gateway response uses `QUARANTINE`. The dataset schema's expected decision uses `REVIEW` for the middle risk band. Do not confuse these values or send `REVIEW` as a gateway decision.

The dataset reference thresholds are:

- Risk below `0.45`: `ALLOW`
- Risk from `0.45` to below `0.75`: `REVIEW`
- Risk `0.75` or above: `BLOCK`

The live OPA policy remains authoritative for the gateway's actual decision.

## Final dataset and advisory metadata

GET /v1/enterprise/datasets is administrator-only. Imported exports can return declared_categories, missing_labels, invalid_labels, label_conflicts, shared_prompt_groups and evaluation_groups. Splits count normalized prompt groups per export. Identical groups use the same assignment across exports. Missing files omit those fields.

When AGENTLOCK_AI_ADVISORY=true, completed Omega enterprise traces can include advisory entries for separate Sentinel and Analyzer contexts. The status is recorded or unavailable. Valid entries include category, assessment, confidence and latency_ms. The enterprise gateway asks for advisory evidence before OPA and after deterministic verification, once per Omega run. It is never accepted as an authorization input.
