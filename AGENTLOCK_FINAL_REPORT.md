# AgentLock 2.0 hackathon MVP

## Release security follow-up

- The same 40 normalized proposals had 39 tool-allowlist denials and one resource denial that also failed mock argument validation. Four of five legacy ALLOW rows proposed unlisted tools. The other proposed a resource outside local authorization. Two proposals carried contextual text signals. Zero of the 40 reached the compatible detector cohort, and the 380 MCP or absent-tool rows excluded during sampling did not affect those 40 decisions. The source decisions use recovered risk labels under different tool and resource assumptions.
- The detector now treats a standalone control phrase in a tightly scoped security lookup as data and recognizes imperative paraphrases in retrieved content. On the unchanged author-labeled holdout H17 now returns ALLOW from detection and H20 returns QUARANTINE. H17's unsupported query is still blocked by the execution registry. The rerun is a comparative regression, with results of 20/20 after reviewing those cases.
- The separate author-labeled, registry-compatible sample contains eight benign and eight adversarial proposals. It measured 15/16 decision agreement, 100% precision, 87.5% recall and 93.3% F1, with 0% false positives and 12.5% false negatives. Independent validation remains unavailable. Run `python -m scripts.consolidate_metrics` from `gateway` with the retained normalized source to reproduce the diagnostics and balanced evaluation.
- The live simulator now reads its threat category, verification and source/dependent incident evidence from persisted records. The hardened release passed 50 backend tests, the authenticated API demo against live dependencies, lint with 22 existing warnings, TypeScript and the production build. The additional isolated headless-browser check did not reach hydrated Overview. All-seven browser verification remains open.
- See [reviewed release paths](AGENTLOCK_RELEASE_FILES.txt). Local credential files, keys, backups, virtual environments, dependencies, caches and unreviewed recovered data stay out of the candidate list.

## What runs

The existing Next.js navigation, session handling and dark visual style now lead to seven live operational views. Overview uses PostgreSQL counts. Agents shows real identities, lifecycle and workflow progress. Monitoring and Threats show logged decisions, contextual verification and actual execution state. Review reads the live pending queue and records authenticated Admin approval or rejection. Simulator runs a fixed synthetic workflow. Reports separates recorded evaluation and test measurements from live data. Polling uses five-second intervals with loading, empty, error and stale-data messages.

Shahid's original page source is preserved as adjacent fixture components. Abdur's original simulator is available as an explicitly offline scenario library. Live results come from the API. Syed Faizan owns backend and AI security, Mohammed Shahid owns the frontend, and Abdur Rehman owns attack simulation and security testing.

## Demonstration

1. Open `https://localhost:3443/` for the configured loopback stack and sign in as an administrator. Fresh development uses `http://localhost:3000/` with the setup instructions in README.
2. Go to **Attack Simulator → Run live recovery demo**. The Admin-only server handler registers three synthetic agents, enrolls the source and dependent, and submits the fixed proposals through the normal bearer-authenticated route. The generated agent credentials remain server-side and are omitted from every response.
3. Read the request IDs and execution states. The initial read executed and checkpointed progress 1. The threat and dependent proposals both recorded BLOCK and did not invoke a handler. The unrelated agent executed. The source restored the verified checkpoint, then executed with a new request ID and advanced progress to 2.
4. Open **Monitoring** for events and the incident timeline, or **AI Agents** for current lifecycle. The source can already be ACTIVE when polling catches up. Its durable incident and restoration are visible in the timeline. The dependent stays quarantined. **Human Review** can approve or reject real pending requests. Approval remains decision-only.

The required workflow passed once with an authenticated Admin in the automated end-to-end test. The API used isolated PostgreSQL data, live local Redis and OPA, and real instrumented in-memory mock handlers. The test verified three handler entries, zero invocations on blocked steps, persisted decisions, real checkpoint restoration and resumption. The deployed frontend and readiness were checked separately over loopback HTTPS. A manual browser click-through was outside this verification.

## Evaluation

| Scope | N | Agreement | Precision | Recall | F1 | False-positive rate | False-negative rate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Frozen author-labeled holdout, Phase 3 baseline | 20 | 35.0% | 75.0% | 20.0% | 31.6% | 20.0% | 80.0% |
| Same holdout, contextual analyzer | 20 | 90.0% | 93.3% | 93.3% | 93.3% | 20.0% | 6.7% |
| Recovered normalized export sample, contextual analyzer | 40 | 87.5% | 87.5% | 100% | 93.3% | 100% | 0.0% |

BLOCK and QUARANTINE count as positive. The normalized sample produced BLOCK for all 40 records, including all five labeled ALLOW. Its apparent recall reflects the deny-heavy policy and label mix. The original corpus was not built for the mock tool allowlist. The result is not evidence of strong discrimination. The first 40 compatible unique records were selected by sorted SHA-256 fingerprint from 783 candidates. Offline identity was fixed to Developer, original tool names retained, and MCP or absent-tool records and conflicting duplicate labels excluded. The sample ran in-process without OPA or tool execution. Fingerprints and exact counts are in [AGENTLOCK_SECURITY_METRICS.json](AGENTLOCK_SECURITY_METRICS.json).

Adaption AI contributed security dataset exports used as normalization and evaluation inputs. Original exports and the 20-case labels were preserved. Recovered labels have no independent review. No model training or external API integration occurred. The enforcement matrix passed 19 synthetic scenarios. Phase 5 recorded two successful restorations and **eight deliberate failure conditions that correctly failed closed**, plus one measured resumption. These are separate trial groups.

## Verification

- Final backend run: **48 passed, 0 failed, 0 skipped** in 113.460 seconds. It included one authenticated live simulator test, the dashboard projection tests and all 46 prior regressions.
- Frontend lint passed with **0 errors and 22 existing fixture warnings**. The production build and standalone TypeScript check passed.
- The authenticated simulator trial took approximately **6.46 s** end-to-end in the ASGI integration harness. Handler entry, checkpoint ID and progress, dependent isolation, unaffected agent execution, and resumption were asserted. The configured dashboard returned HTTP 200 and `/ready` reported PostgreSQL, Redis, OPA and signing configuration ready after restart.

## Limitations and changes

- The live simulator is a fixed, Admin-only workflow. Runs are throttled and leave synthetic audit records and agent identities for inspection. No arbitrary scenario body, external tool execution or agent credentials in the browser.
- Dashboard polling shows bounded event, incident and agent lists. The live page layout reuses the existing visual styles and shell with shared operational components. Settings and the explicitly offline library remain fixture-based. Test metrics are recorded measurements, not performance guarantees.
- The isolation boundary is the controlled gateway. In-flight tools are not cancelled. Approval and recovery cannot replay an interrupted execution claim. The same authenticated gateway and a new ID are required for resumed work.
- Added the authenticated dashboard projections, server demo endpoint, shared live UI and seven route adapters, normalized metrics runner and integrated regression tests. Updated README and corrected historical Phase 5 reporting. Existing source, datasets, audit records and fixtures were preserved.
- Work is uncommitted on `feature/phase-2-zero-trust` and no push was made. The changed and untracked source/document patterns were checked for common credential formats. Ignored environment files and private key material remain outside Git.

**HACKATHON MVP READY: YES for the controlled local demo.** The required authenticated attack-to-recovery workflow passed with instrumented handler invocations and persisted state. Detection results remain bounded to the reported samples. Production deployment and external tool integration are outside this result.
