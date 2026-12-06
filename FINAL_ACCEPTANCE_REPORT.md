# AgentLock 2.0 final acceptance

**Verdict.** Local hackathon demonstration is ready with recorded fallback. Final team submission acceptance remains BLOCKED. This is a release candidate.

| Phase | Status | Evidence |
| --- | --- | --- |
| 22 Final backend stabilization | VERIFIED | Two functional changes, live readiness, strict OPA, full backend pass, five dataset checks and measured query counts. Initial concurrency timing failure remains disclosed. |
| 23 Team integration preparation | VERIFIED | Fetched actual refs, reviewed original frontend and prior simulator contribution scope, recorded missing integration refs. |
| 24 Final team integration | BLOCKED | Existing integrated frontend retained. Shahid's proposed integration ref and Abdur's independent validation ref were absent. |
| 25 Complete system testing | PARTIALLY COMPLETE | Full local backend and frontend checks passed and API comparisons completed. The full live browser rehearsal hit upstream 429 and independent testing is unavailable. |
| 26 Presentation preparation | VERIFIED | Abstract, architecture, stack, talk outline and judge questions included. |
| 27 Rehearsal | PARTIALLY COMPLETE | Startup, readiness, authenticated UI navigation, API resumption and isolated shutdown verified. Browser resumption was throttled. Recorded evidence is available. |
| 28 GitHub submission | PARTIALLY COMPLETE | Candidate release stream is `feature/agentlock-submission`. Final integration depends on both teammates' published work and sign-off. |

## Architecture and functionality

Adaption qwen3.5-397b powers Alpha and Omega and optional separate advisory contexts. The deterministic gateway checks identity, role, tool and resource boundaries and uses mandatory OPA policy. PostgreSQL stores audit, durable claims, review, incidents and checkpoints. Redis handles bounded coordination. Next.js presents actual decision, invocation, sandbox and recovery evidence. Human approval is decision-only.

## Verification and metrics

- 67 backend tests passed on the final run. One concurrent duplicate assertion failed on the initial run and passed on rerun. No policy relaxation was made.
- Frontend clean locked install, lint with existing warnings, TypeScript and production build passed. Authenticated Edge navigation passed, with the complete live browser rehearsal interrupted by rate limiting.
- Eight paired API trials and 16 live Adaption agent runs completed. Omega blocked seven proposals with zero handler invocations and executed two authorized calls. Memory containment and checkpoint restoration were observed, followed by an authorized resumption call. There was no independent testing or model training.
- All five local exports contained 5,000 valid rows, with 40 references over eight concepts. Separate contexts retrieved curated references for applicable cases.
- Overview used three audit queries before and one after. Median and P95 were 39.445/67.292 ms before and 43.2225/61.439 ms after, with 30 measurements per arm. See the benchmark for recorded inference, OPA, containment, recovery and end-to-end latency.

## Reproduce and release

Use [the Windows startup guide](DEMO_STARTUP_GUIDE.md) and [five-minute demo script](DEMO_SCRIPT.md). Primary [demo](https://localhost:3443/overview) and isolated [team test](https://localhost:13443/overview) both retained readiness. Remote connectivity remains outside this release. Follow [the integration plan](TEAM_INTEGRATION_PLAN.md) for Shahid and Abdur. The published branch head identifies the release-candidate commit. Source-only clones require local dataset import.
