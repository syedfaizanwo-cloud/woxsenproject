# AgentLock 2.0 — API Integration Reference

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
