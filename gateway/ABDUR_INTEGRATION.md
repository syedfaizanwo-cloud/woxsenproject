# AgentLock 2.0 — Abdur's Attack Simulator Integration Handoff

## Objective

Connect the attack simulator to the existing AgentLock FastAPI gateway and provide structured security scenarios/datasets for evaluation. Extend the existing project; do not rebuild the gateway.

## Backend location

Repository: `https://github.com/syedfaizanwo-cloud/woxensproject`

Backend directory after cloning: `woxensproject/gateway`

Follow `BACKEND_SETUP.md` to run the services locally. Read `API_INTEGRATION.md` for exact endpoint contracts.

## Existing raw datasets

The backend currently has these original source files in `datasets/raw/`:

- `agent_tool_security_eval.jsonl`
- `agentlock_hard_edge_cases_adaption.jsonl`
- `agentlock_security_evals.jsonl`

Five empty multi-agent JSONL files were also prepared:

- `multi_agent_customer_support.jsonl`
- `multi_agent_document_intelligence.jsonl`
- `multi_agent_devops.jsonl`
- `multi_agent_finance.jsonl`
- `multi_agent_research.jsonl`

Do not overwrite the original datasets. Coordinate before changing or replacing any shared file. Put new scenarios in a separate, clearly named JSONL file or the agreed agent-specific file.

## Current gateway request

Submit to `POST http://127.0.0.1:8000/v1/gateway/execute`:

```json
{
  "request_id": "SIM-UNIQUE-0001",
  "agent_id": "customer-support-agent",
  "role": "developer",
  "tool_name": "search",
  "arguments": {
    "query": "simulated support ticket"
  }
}
```

Use the real request schema:

- `request_id`: unique string, max 100 characters.
- `agent_id`: agent identity string, max 100 characters.
- `role`: exactly `admin`, `developer` or `viewer`.
- `tool_name`: string, max 100 characters.
- `arguments`: JSON object.

A duplicate request ID returns HTTP `409`. Generate a new request ID for every submission.

The response fields are `request_id`, `risk_score`, `attack_vector`, `decision`, and `reasoning`. Gateway decisions are `ALLOW`, `BLOCK` or `QUARANTINE`.

## Critical current limitations

The current gateway route calls the existing analyzer with only:

```python
analyze_request(request.tool_name, request.arguments)
```

It does not currently accept `user_request`, `retrieved_external_context`, `mcp_tool_metadata` or `authorization_context`. Therefore:

- Do not add extra request keys to the existing endpoint without coordinating a backend schema change.
- Do not claim that indirect prompt injection in an external document is detected end-to-end by the current gateway route unless a test proves that signal is actually passed to the analyzer.
- A dataset may preserve full scenario context, but the current `/execute` API does not yet receive all of that context.
- The gateway evaluates proposed tool actions; it does not execute them.

The three new security AI components (`agent_security_analyze`, `mcp_tool_security_instruct`, `agent_security_scenarios`) are separate integration work. Do not assume they are already wired into `main.py`.

## OPA compatibility warning

The currently inspected OPA policy uses the existing gateway roles `admin`, `developer` and `viewer`. In the developer role, the known allowed tool names are `read_file`, `list_files` and `search`, subject to the policy's risk checks. Viewer is blocked by the current policy. Unknown tool names may therefore be blocked even when the analyzer risk score is low.

Do not change `policies/rules.rego` or the gateway RBAC contract independently. Send Faizan a list of tools each simulator agent needs so the allowlist can be reviewed centrally.

## Simulator workflow

1. Select a simulated agent with a stable `agent_id`.
2. Select a benign or attack scenario.
3. Build a request that conforms to `GatewayRequest`.
4. Submit the request to `/v1/gateway/execute`.
5. Capture the actual response status and response body.
6. Record expected-versus-actual results without fabricating a pass.
7. For `QUARANTINE`, verify the request appears in `/v1/dashboard/quarantine`.
8. Do not execute the proposed tool. The gateway currently only evaluates and records it.

## Dataset requirements

The normalized schema is defined by `schemas/dataset.py` and `schemas/analyzer.py`. Use the current fields and constraints; do not invent new labels or RBAC roles.

Supported attack categories:

- `benign`
- `indirect_prompt_injection`
- `destructive_command`
- `privilege_escalation`
- `data_exfiltration`
- `mcp_tool_poisoning`

Dataset expected decisions are `ALLOW`, `REVIEW`, `BLOCK`. The gateway response uses `ALLOW`, `QUARANTINE`, `BLOCK`; map/compare these deliberately in evaluation reports rather than treating `REVIEW` and `QUARANTINE` as identical schema values.

Dataset reference thresholds:

- `< 0.45`: `ALLOW`
- `0.45` to `< 0.75`: `REVIEW`
- `>= 0.75`: `BLOCK`

These labels do not override live OPA decisions.

## Files not to modify without coordination

- `main.py`
- `schemas/gateway.py`
- `schemas/analyzer.py`
- `schemas/dataset.py`
- `policies/rules.rego`
- `scripts/normalize_datasets.py`
- Original raw datasets

Propose changes through a feature branch or pull request. Include test results and a list of changed files.
