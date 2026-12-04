# AgentLock 2.0 — Shahid's Frontend / SOC Dashboard Integration Handoff

## Objective

Connect the existing frontend to the real AgentLock FastAPI backend. The backend is authoritative for security decisions; the frontend must display its responses and must not implement a second policy engine.

## Backend location and local startup

Repository: `https://github.com/syedfaizanwo-cloud/woxensproject`

Backend directory: `woxensproject/gateway`

Follow `BACKEND_SETUP.md` to run PostgreSQL, Redis, OPA and FastAPI. Local API base URL:

`http://127.0.0.1:8000`

Swagger UI:

`http://127.0.0.1:8000/docs`

Use `API_INTEGRATION.md` for complete request and response details.

## Current endpoints

| Method | Endpoint | Frontend use |
|---|---|---|
| GET | `/health` | Basic backend health indicator |
| POST | `/v1/gateway/execute` | Submit a proposed agent operation |
| GET | `/v1/dashboard/quarantine` | Populate the human-review queue |
| GET | `/v1/dashboard/logs?limit=50&offset=0` | Populate audit logs with pagination |
| POST | `/v1/dashboard/approve/{request_id}` | Submit an approval decision |
| POST | `/v1/dashboard/reject/{request_id}` | Submit a rejection decision |

## Gateway request and response

Request body:

```json
{
  "request_id": "FRONTEND-UNIQUE-0001",
  "agent_id": "customer-support-agent",
  "role": "developer",
  "tool_name": "search",
  "arguments": {
    "query": "ticket status"
  }
}
```

Required role values are `admin`, `developer`, `viewer`.

Response shape:

```json
{
  "request_id": "FRONTEND-UNIQUE-0001",
  "risk_score": 0.05,
  "attack_vector": "benign",
  "decision": "ALLOW",
  "reasoning": "Illustrative assessment."
}
```

The numeric values and decision above are illustrative, not a guaranteed outcome for the sample request.

## Audit log page

Call:

`GET /v1/dashboard/logs?limit=50&offset=0`

The response envelope contains `total`, `limit`, `offset` and `logs`.

Each log includes:

- `request_id`
- `agent_id`
- `role`
- `tool_name`
- `arguments`
- `risk_score`
- `attack_vector`
- `decision`
- `reasoning`
- `review_status`
- `reviewer_id`
- `reviewed_at`
- `review_reason`
- `created_at`

Pagination constraints: `limit` must be 1–200; `offset` must be at least 0.

## Quarantine page

Call:

`GET /v1/dashboard/quarantine`

Response envelope:

```json
{
  "total": 0,
  "requests": []
}
```

For each queue item, use the actual returned object fields. Queue entries are based on the gateway request that was saved to Redis (`request_id`, `agent_id`, `role`, `tool_name`, `arguments`). Handle an empty queue and backend errors.

## Human review actions

Both approval and rejection require this JSON body:

```json
{
  "reviewer_id": "security-reviewer-01",
  "reason": "Reviewed the request and recorded the decision."
}
```

Approval:

`POST /v1/dashboard/approve/{request_id}`

Rejection:

`POST /v1/dashboard/reject/{request_id}`

On success, the response includes review details and queue synchronization information. It also explicitly returns:

`"execution_status": "NOT_EXECUTED"`

**Critical:** Approving a quarantined request does not execute the proposed tool. The UI must say it was approved for the recorded review workflow, not that the operation ran. Similarly, rejection records the review decision; it is not a tool-execution action.

Handle HTTP `404` for a request not found and HTTP `409` for a review conflict/invalid state. Do not optimistically remove or mark the item approved/rejected before the backend confirms success. Disable action buttons while a request is in progress, show the backend result, and refresh the queue after success.

## Current backend constraints

- The current gateway request includes `request_id`, `agent_id`, `role`, `tool_name`, `arguments` only.
- Do not send additional prompt/context/authorization fields unless the backend schema is updated and the new contract is published.
- The gateway evaluates a proposed action; it does not execute it.
- The current endpoint's returned `decision` values are `ALLOW`, `BLOCK`, `QUARANTINE`.
- Dataset expected labels use `REVIEW` for the middle band. The frontend should display the live gateway's `QUARANTINE` value, not assume its API response is `REVIEW`.

## Frontend implementation requirements

- Keep the API base URL configurable (local default: `http://127.0.0.1:8000`).
- Centralize API calls in a shared API client/service.
- Use the real API response; do not hardcode dashboard counts or mock live events.
- Provide loading, empty, error, retry and backend-disconnected states.
- Preserve pagination parameters and use server-side pagination for audit logs.
- Never connect the browser directly to PostgreSQL or Redis.
- Do not calculate or override risk scores or OPA decisions in the frontend.
- Verify browser CORS using the actual frontend development origin. If the browser reports a CORS error, tell the backend owner the exact origin; do not work around it by weakening security or using a public wildcard in production.

## Files and backend contracts

Do not change FastAPI routes, Pydantic schemas, OPA policy or database code independently. Submit required API changes for review on a feature branch or pull request. Include the request/response examples and screenshots when handing back the frontend.
