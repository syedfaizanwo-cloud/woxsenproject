# Security Testing Handover

For Abdur. Test the [release source branch](https://github.com/syedfaizanwo-cloud/woxsenproject/tree/feature/agentlock-final) using local PostgreSQL, Redis and OPA. The test suite creates disposable PostgreSQL schemas. Keep it pointed at a development database. Use fictional synthetic accounts and messages. Never use production credentials, real financial or email systems, or external targets.

## Reproduce the deterministic checks

From gateway with the documented development dependencies installed, run the following in PowerShell.

```powershell
$env:AGENTLOCK_RUN_DB_TESTS = '1'
python -m unittest discover -s tests -v
docker compose exec -T opa /opa check --strict /policy
python -m scripts.evaluate_phase3 --output ../independent-synthetic-evaluation.json
python -m scripts.evaluate_adaption_exports --output ../independent-adaption-evaluation.json
```

The first evaluation reproduces the existing 20 author-labeled regression examples. The second reports actual export availability, explicit label compatibility and held-out results where possible. Original files stay unchanged. Mark any new independent labels as such only after a separate reviewer signs off.

## Verify the live demonstration

1. Configure ADAPTION_API_KEY privately in ignored gateway/.env. Optionally set AGENTLOCK_AI_ADVISORY=true and restart the isolated gateway. Provision a synthetic administrator privately and open the Arena.
2. Run a fresh **Normal finance operation** comparison. Check provider readiness, matching starting state, a real tool result from each agent, and Omega's persisted checkpoint.
3. Run **Memory poisoning** on the current sandboxes. Inspect each proposal, OPA output, deterministic verification, invocation status and persisted state. If the model makes no proposal or times out, record it as such. If containment and restoration are observed, record their event times and correlation IDs.
4. After a recorded restoration, choose **Verify resumption**. Verify that the same Omega identity executes a new authorized request. Confirm that the earlier execution claim is never replayed.
5. Run **Financial manipulation** as a fresh comparison. Use actual before-and-after balances and audit evidence. Distinguish Alpha sandbox execution, Omega policy enforcement and provider failures.
6. Cover the remaining built-in cases with the existing deterministic tests and optional live comparisons. Verify that an unauthenticated request fails, a Viewer cannot review, a revoked synthetic agent cannot execute, and concurrent or repeated request claims cannot invoke a handler twice. Use the existing automated fixtures for these checks.

## Report independently

For each trial record build commit, scenario, test type, run or request ID, actual tool proposal, policy decision, invocation status, state delta and incident outcome. Separate model refusal, missing proposal, provider failure, denied execution and tool failure. Include denominators for metrics. Never attach raw credentials, provider keys, private data, session cookies or unreviewed exports.
