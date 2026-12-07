# AgentLock 2.0 final acceptance

**Ready for a local hackathon demonstration. Release-candidate status retained.** Full Shahid dashboard reconciliation and independent validation remain open. Use the recorded fallback when live Adaption is throttled.

## Candidate

The isolated submission worktree preserved the original checkout and running demo environments. Fetched Shahid's integration commit 5e15734 and integrated his landing and demo routes while retaining the verified dashboard, session guard and Battle Arena. Abdur's prior development is available at 5c49771. The proposed independent validation branch and reviewed label artifact remain absent.

The gateway still uses PostgreSQL for durable claims and recovery, Redis for coordination and OPA for authoritative policy. Adaption supplies operational inference and optional advisory results only. The candidate rejects non-finite arguments, returns explicit HTTP 429 guidance and retries transient OPA reads once with the same contract checks. No tool or whole run is replayed.

## Evidence

- Final backend regression passed 69 tests. The earlier 68-test run recorded one fail-closed duplicate assertion failure. See [test results](FINAL_INTEGRATION_TEST_REPORT.md).
- Strict OPA, frontend locked install, TypeScript, production build and authenticated browser navigation passed. Existing lint warnings remain. See [frontend integration](FRONTEND_INTEGRATION_REPORT.md).
- Three fresh paired API trials completed in 67.584 seconds. Omega invoked authorized finance and resumption calls, blocked the memory proposal before invocation, and restored the checkpoint. The benchmark also retains eight historical live pairs for broader comparison.
- Five datasets, 5,000 structural validations, 40 references and eight concepts verified. Four generated-reference examples were evaluable and 12 candidates remain in the local review queue. No training or independent label sign-off occurred.
- Three-trial paired latency mean 22.528 seconds, median 19.009 seconds and P95 31.526 seconds. These are rehearsal measurements with a small sample, not a production latency estimate. The earlier Overview change reduced audit queries from three to one while raising median latency and lowering P95 in 30 trials per arm.

## Access and documentation

Both [main demo](https://localhost:3443/overview) and [isolated environment](https://localhost:13443/overview) passed health and readiness. LAN diagnostic probes timed out. Remote private HTTPS remains unverified.

- [Acceptance gates](FINAL_ACCEPTANCE_CHECKLIST.md) and [integration inventory](FINAL_INTEGRATION_INVENTORY.md)
- [Architecture](PROJECT_ARCHITECTURE.md), [API contract](FRONTEND_API_CONTRACT.md), [security audit](FINAL_SECURITY_AUDIT.md), and [evaluation](SECURITY_EVALUATION_REPORT.md)
- [Windows startup commands](DEMO_STARTUP_GUIDE.md), [five-minute runbook](DEMO_SCRIPT.md), [recorded benchmark](PERFORMANCE_BENCHMARK.json), and [troubleshooting](DEMO_TROUBLESHOOTING.md)
- [Fifteen-slide speaking notes](HACKATHON_PRESENTATION_CONTENT.md), [judge Q&A](JUDGE_QUESTIONS_AND_ANSWERS.md), and [known limitations](KNOWN_LIMITATIONS.md)

The branch remains feature/agentlock-submission. Its verified remote head identifies the release candidate.

## Acceptance closure evidence

Shahid's branch advanced to d895486. The six live dashboard layouts and scoped editorial styling are integrated. The verified Arena, architecture, Simulator and Settings remain on their existing implementations. No backend or policy source changed. Abdur's independent validation branch and signed findings are still unavailable, and Shahid's acceptance has not been received.

The full backend suite passed 69 tests in 108.629 seconds. Strict OPA, TypeScript and production build passed. Frontend lint reported 22 existing warnings and no errors. The isolated authenticated Edge run verified all nine routes, mobile widths, theme changes, logout, approval persistence with no invocation, and the protected checkpoint recovery and resumption workflow. A first harness attempt stopped at login while its fixture and browser used different event loops. The final harness used the same HTTPS service for both. A second attempt reached the app but failed on exact-case heading matching. The adjusted harness passed.

The five-minute guide was checked against the current screens. The existing recorded JSON fallback parsed and contains the earlier authorized, blocked, restoration and resumption evidence. This pass rehearsed the protected workflow in-browser. It did not repeat the earlier three live Adaption pairs or time a full narrated presentation.

Local judging remains ready. The release remains a candidate while teammate sign-off and independent findings are pending.
