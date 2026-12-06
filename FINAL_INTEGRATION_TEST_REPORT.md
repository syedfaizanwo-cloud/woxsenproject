# Final integration test report

Candidate based on `f538daa` and the previously integrated frontend. Tests used local, isolated PostgreSQL test schemas with live Redis and OPA.

| Check | Actual result |
| --- | --- |
| Full backend suite | 67 passed, 0 failed, 0 skipped in 122.135 s on the final run. Earlier overlapping run had 66 passes and one concurrent-duplicate assertion failure, with zero instrumented calls instead of one. The test passed on the rerun with no security changes. Root cause remains unconfirmed. |
| Strict OPA | Passed. Running mounted Rego matched candidate bytes. Both demo readiness routes passed after candidate shutdown. |
| Frontend clean install, lint, TypeScript, build | Locked install and all checks passed. Lint emitted existing unused-code warnings. |
| Authenticated Edge navigation | Passed for nine dashboard routes, desktop architecture layout and 390 px widths, dataset inspector, light and dark themes, presentation fallback, and logout returning 401 for session identity. Native fullscreen and comprehensive accessibility audit remain unverified. |
| Live Edge flow | Normal operation, live model progress, memory detection, ordered stage events, five inspectors, blockade and checkpoint restoration observed. The full browser test failed at resumption because the provider returned HTTP 429 for both agents. |
| Live API comparison | Eight paired trials, including seven original security or finance cases plus resumption. All 16 agent runs completed. Omega invoked the normal and resumption calls and blocked seven proposals with zero denied invocations. |
| Contracts | Generated OpenAPI byte-identical to the release snapshot. |
| Team acceptance | BLOCKED. Proposed frontend integration and independent security validation refs are absent at origin. |

Backend tests cover session refresh and replay, authorization, PostgreSQL review persistence, credential revocation, Redis unavailability, OPA connection failure, DB write failure, provider timeout or invalid responses, duplicated requests and interrupted execution or recovery checks. Dependency failure tests use isolated faults within the harness. The existing demo services were kept online.

The recorded live trial set covers normal finance, memory poisoning, authorized resumption, financial manipulation, sensitive leakage, direct instruction manipulation, database deletion and privilege abuse. Live outcomes are conditional on the proposals received, with one pair per scenario. Detailed timings and sanitized evidence are in [the benchmark](PERFORMANCE_BENCHMARK.json).
