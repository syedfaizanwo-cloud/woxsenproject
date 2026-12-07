# Final acceptance checklist

| Gate | Status | Evidence or blocker |
| --- | --- | --- |
| 1 Latest Shahid frontend | BLOCKED | Landing integrated from 5e15734. Full dashboard design reconciliation and teammate acceptance remain open. |
| 2 Backend regression | PASS | See the integration test report for the final run and the earlier failed assertion. |
| 3 Strict OPA | PASS | Strict check passed against the locally mounted policy. Repo Rego unchanged. |
| 4 Frontend build | PASS | Locked install, TypeScript and build completed. Lint had 22 warnings and zero errors. |
| 5 Authenticated browser | PASS | Edge traversed nine dashboard routes and verified logout. Landing and 390 px layout checked. Measure live API workflow separately. |
| 6 Mandatory authorization | PASS | Synthetic denial and failure tests observed no blocked invocations. OPA remains mandatory. |
| 7 Duplicate execution | PASS | Repeated 20 six-way requests sharing one request ID within each round. Earlier failing round blocked before any invocation. |
| 8 Containment and resumption | PASS | Latest live API rehearsal recorded memory isolation, checkpoint restoration and an authorized new request. |
| 9 Datasets | PASS | Five imports, 5,000 structurally valid records, 40 references, eight concepts. |
| 10 Provider failure | PASS | Mocked HTTP 429 stops without retry or dispatch and reports numeric cooldown. Prior live 429 retained as evidence. |
| 11 Independent validation | BLOCKED | Abdur's independent branch and review sign-off absent. |
| 12 Demonstration | PASS | Local startup guide, successful live API core, five-minute runbook and labeled recorded fallback. |
| 13 Documentation | PASS | Current gates, history, evaluation limits, reproducible startup and 32 judge questions documented. |
| 14 Verified GitHub commit | PASS | The feature/agentlock-submission ref is the release-candidate stream. Verify the current commit using GitHub or git ls-remote. |
| 15 Release exclusions | PASS | Reviewed tracked paths and credential patterns. Raw datasets and local artifacts remain ignored. |

Final team acceptance requires gates 1 and 11. Private remote authentication and comprehensive accessibility testing remain unverified.
