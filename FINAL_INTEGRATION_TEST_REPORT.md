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

## Latest candidate verification

| Check | Result | Evidence |
| --- | --- | --- |
| Full backend | PASS | 69 passed, zero failed or skipped in 116.140 seconds. |
| Earlier regression | FAIL | 67 of 68 passed. The concurrency assertion observed policy evaluation failure and zero calls. |
| Six-way repeated duplicate submissions | PASS | 20 of 20 rounds in 44.725 seconds after the read-only retry change. Each round used a fresh request ID shared by six calls and produced one 200, five 409s and one handler invocation. |
| Earlier stress | FAIL | Initial 20-round attempt had 12 passes, one fail-closed zero-invocation round and seven fixture login throttles. With one session, 19 of 20 passed before the retry change. The failed round returned BLOCKED before invoking a handler. |
| Provider handling | PASS | Mock 429 honored the numeric Retry-After in guidance without a second call or mutation dispatch. Existing invalid output and timeout tests passed. |
| OPA checks | PASS | Strict local validation and regression coverage. Retry on transient read errors keeps the policy version check. |
| Frontend | PASS | Clean locked install, TypeScript, lint with 22 warnings and no errors, and production build including /landing. |
| Browser | PASS | Landing, admin login, nine dashboard routes, 390 px no-overflow checks, dark and light preferences, dataset inspector, fullscreen fallback and logout. Initial run overlapped the build and failed to find the landing page. A later run reached all assertions and timed out during browser cleanup. Final run passed. |
| Live rehearsal | PASS | Three authenticated API pairs before the OPA retry edit, with memory restoration and authorized resumption. Six operational agent runs completed. |
| Independent validation and private remote login | BLOCKED | No signed validation or Shahid device confirmation. |
| Full native fullscreen, exhaustive UI interaction and accessibility audit | SKIPPED WITH REASON | The isolated Edge harness verified representative controls and fullscreen fallback. It does not cover every control or native fullscreen. |

The local screenshot set contains 11 PNGs in the ignored master-screenshots directory, including landing, desktop Overview and all nine mobile dashboard views. The same PostgreSQL, Redis and OPA remained available to both existing demos.

## Acceptance closure run

- PASS: 69 backend tests, no failures or skips, in 108.629 seconds. Strict OPA passed.
- PASS: Lint with 22 existing warnings, TypeScript and production build.
- PASS: One complete isolated Chromium Edge navigation and workflow test. It exercised nine routes, 390 px bounds, approval persistence and absence of tool invocation for review, protected recovery and resumption, light and dark themes, and logout.
- FAIL: Two earlier browser harness attempts stopped at login and a case-sensitive heading assertion. The final harness passed.
- PASS: Both existing local HTTPS readiness endpoints.
- VERIFIED RECORDED: The fallback benchmark loads and contains the earlier three live paired comparisons. Full narrated timing and independent testing were not repeated.
