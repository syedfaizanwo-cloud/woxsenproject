# Final security audit

Scope covers the local release candidate and the controlled synthetic tool registry. See [integration test evidence](FINAL_INTEGRATION_TEST_REPORT.md) and [recorded timings](PERFORMANCE_BENCHMARK.json).

| Surface | Finding or verification |
| --- | --- |
| Authentication and review | Preserved session, role, origin, CSRF and administrator checks. Review remains attributed and decision-only. |
| Authorization | Preserved OPA contract version, authorization-first enforcement, durable claim, final credential and policy rechecks, and fail-closed path. Running strict-validated Rego matches candidate bytes. |
| Model argument parsing | Fixed non-finite numeric inputs including numeric overflow. Strict parse rejects them before Alpha or Omega dispatch. |
| Advisory and retrieval | Separate live contexts produced structured advice. An observed disagreement did not permit a denied financial action. Runtime references carry curated metadata, with original exports remaining local. Advisory failures use the deterministic path. |
| Sandbox and state | Per-agent state, operation schema and synthetic resource restrictions preserved. Seven blocked live proposals never called handlers. |
| Containment and recovery | Verified isolation and restoration during memory poisoning. Subsequent authorized run invoked Omega's handler in the preserved sandbox. No interrupted claim replay. |
| Concurrency and consistency | Durable claim and state locks preserved. See the integration report for the initial duplicate assertion and retest. |
| Credentials and exposure | Backend-only provider key, exact origins, private dependency bindings and loopback demos. LAN access is outside this audit. |

Residual risks include model variability and throttling, incomplete independent dataset labels, no crash-time replay guarantees, absent external connector enforcement, and outstanding team acceptance. Keep the reference and sandbox scope controlled.

## Latest reliability investigation

The intermittent duplicate-request test reproduced a fail-closed OPA availability or contract failure before durable execution. The settled response was BLOCKED with zero attempts and no invocation. The other five requests returned 409. The specific underlying transport or response error remains unconfirmed. The gateway now retries only read-only OPA evaluation once on a timeout or network error. The retry still requires a current version and valid decision.

Provider HTTP 429 now returns bounded guidance derived from a numeric Retry-After when supplied, ends the inference request immediately, and does not replay handlers or whole runs.
