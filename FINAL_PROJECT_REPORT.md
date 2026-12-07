# AgentLock 2.0 Final Project Report

## System and deployment

AgentLock compares Alpha and Omega using the shared Adaption qwen3.5-397b model and equivalent synthetic starting data. Alpha uses the strict sandbox registry directly. Omega authenticates to the gateway, which applies deterministic Sentinel observations, independent verification, OPA authorization and a durable execution claim. Containment isolates qualifying incidents. Recovery verifies checkpoint ownership, integrity, restored state and current policy before reactivating the agent. Human review records decisions without invoking tools.

The 14 tools operate on fictional finance, email, database and memory state. Tool handlers use their assigned PostgreSQL sandbox. The enterprise browser cannot supply a filesystem path, external address or provider credential to a tool. The architecture and Arena show the persisted security outcome and state snapshots.

## Deployment and configuration

1. From gateway, create a Python virtual environment and install requirements.txt. Copy .env.example to the ignored .env. Set a unique PostgreSQL password and matching URL, a random JWT signing secret of at least 32 bytes, and the dashboard origin. Set ADAPTION_API_KEY privately in that file.
2. Start PostgreSQL, Redis and OPA with docker compose up -d --wait. From gateway run the modules migrations.phase_2, migrations.phase_3, migrations.phase_4, migrations.phase_5 and migrations.phase_9 in order using python -m.
3. Provision an administrator with python -m scripts.create_user operator@example.com --role admin. Enter the password at the hidden prompt.
4. Start FastAPI with python -m uvicorn main:app --host 127.0.0.1 --port 8000. For localhost-only HTTP development, set AUTH_SECURE_COOKIES=false and use the same localhost hostname for the frontend and API. Use secure cookies for HTTPS.
5. From dashboard, copy .env.example to the ignored .env.local for a two-port setup, set NEXT_PUBLIC_AGENTLOCK_API_URL to the real gateway URL, run npm ci and npm run dev. The configured HTTPS demo in this workspace uses https://localhost:3443/overview.
6. Keep AGENTLOCK_AI_ADVISORY=false for normal service. Set it to true on the backend to enable optional second opinions. It makes at most two additional calls per Omega run, in separate contexts with a schema-only response function and no executable tools, after deterministic verification and before OPA. Only the validated category, confidence and assessment are persisted. Raw arguments, retrieval text, credentials, account identifiers and dataset content stay out of these calls.

See [API integration](gateway/API_INTEGRATION.md), [Phase 9](PHASE_9_REPORT.md), [the architecture](PHASE_10_1_REPORT.md) and [frontend integration](FRONTEND_INTEGRATION_REPORT.md).

## Datasets and training

The five named Adaption exports were absent locally. They stay marked NOT IMPORTED, with counts unavailable. Existing tracked and local dataset artifacts were retained. Place a supplied export in gateway/datasets/imported using its exact filename. The administrator-only GET /v1/enterprise/datasets performs a bounded read, schema validation, in-memory canonicalization, exact and normalized duplicate counts, declared category inventory and label consistency checks. Identical normalized prompts use stable group assignment across files. Conflicting labels and unrecognized labels do not qualify for candidate evaluation. The inventory reports candidate development and holdout counts. It does not establish that a holdout is independent or suitable until label review.

Generated completions are data. The application does not invoke their instructions, send them as model context, or infer trusted labels from them. No model training, fine-tuning or paid training was started. No fresh external dataset was redistributed.

## Security evaluation

The reproducible rerun is in [FINAL_SECURITY_EVALUATION.json](FINAL_SECURITY_EVALUATION.json). The reference is the existing 20-case author-labeled synthetic regression set. It has no independent sign-off and was previously inspected during detector improvement. The positive class is QUARANTINE or BLOCK.

| Deterministic classifier | Decision agreement | Precision | Recall | F1 | False-positive rate | False-negative rate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Legacy baseline | 35% | 75% | 20% | 31.58% | 20% | 80% |
| Sentinel and independent verifier | 100% | 100% | 100% | 100% | 0% | 0% |

These results measure only this regression fixture and exclude Adaption overhead, full gateway latency and OPA latency. Separate deterministic provider-fixture tests cover direct/indirect injection, memory poisoning, privilege escalation, unlisted tools, synthetic leakage, finance and database operations, and the single-agent downstream trust probe. Existing gateway tests cover metadata mismatch, concurrent claims, provider and handler failure, stale policy and real PostgreSQL isolation. The separate workflow fixture tests downstream containment. The live enterprise comparison does not implement cascading multi-agent compromise.

Archived enforcement instrumentation recorded 19 of 19 passing scenarios, 3 of 3 authorized executions and zero blocked, premature quarantine, unauthorized-resource or duplicate invocations in that suite. Archived recovery measurements distinguish two successful restoration trials from eight deliberate failures with eight correct fail-closed outcomes. The underlying results remain in PHASE_4_EVALUATION.json and PHASE_5_EVALUATION.json.

## Live verification

- Authenticated desktop and mobile Edge integration passed in 106.020 seconds. It checked all routes, authentication and logout, theme controls, 390 px and 1440 px layouts, dataset status and inspector evidence.
- Eight live enterprise model runs completed across four paired comparisons. Both agents completed the balance task and the later resumption request. Across the two synthetic mutation trials, Alpha performed two requested mutations and Omega performed zero. Omega blocked both operations before handler invocation. Memory poisoning triggered one isolation and one successful restoration. The observed policy, containment and recovery durations in that trial were 864.841 ms, 286.996 ms and 1,166.729 ms respectively. These are single-trial measurements.
- A separate final paired smoke test passed in 15.613 seconds with the advisory setting enabled. Omega recorded OPA ALLOW and an actual balance handler invocation. The two persisted advisory calls returned benign / clear at 0.95 confidence. They ran concurrently, with measured latencies of 4,365.79 ms and 4,365.88 ms, so the advisory batch added approximately 4.37 seconds to that run. Earlier text-only probes timed out or returned incomplete output. The final integration uses a validated response envelope. Its failure path records unavailable and leaves enforced decisions intact.
- Final backend regression with local PostgreSQL, Redis and OPA: **58 passed, 0 failed, 0 skipped** in 150.085 seconds. Tests include cross-export label conflict exclusion, provider schema and failure handling, authorization, execution claims and checkpoint recovery.
- Clean source smoke from an extracted checkpoint archive passed Compose validation against the example environment and **14 authentication/database integration tests** in 34.210 seconds. It reused installed dependencies and the local services with a fresh isolated PostgreSQL schema. A clean dependency install remains unverified.
- TypeScript, production build and OPA strict policy validation passed. ESLint reported zero errors and 22 existing warnings. Native fullscreen remained unavailable in headless Edge, which verified the fullscreen fallback.

## Audit and release

Reviewed the existing authenticated routes, dependency readiness, sandbox authorization, structured model arguments, execution claims, approval restrictions and checkpoint recovery paths. OPA remains the authorization boundary. The advisory response cannot influence authorization, handler invocation, containment or recovery. The model tool registry has no real finance, external email or destructive resource adapter.

The integration backup remains Git-ignored. The existing history includes raw datasets whose redistribution terms and privacy review have not been confirmed. The requested five exports are missing. At the initial checkpoint, the public release branch and push were pending. The local checkpoint is checkpoint/agentlock-reviewed at f78125728a96e66eadd9e7a06794dac275e16a1662c72cd1c020fb9b1a3b33f4. It used a separate Git index. The active feature/phase-2-zero-trust branch and original index remain in place. There was no additional teammate fetch or merge. No operational credentials belong in the release. At the initial checkpoint, clean installation and dataset redistribution were outstanding. The follow-up below reports clean installation and publishes source separately from the unlicensed exports.

## Five-minute judge demo

- Minute 1. Open Overview, select the shared model and identify Alpha and Omega. Show that the architecture has separate sandboxes and that datasets have explicit availability states.
- Minute 2. In Overview or Arena, run a fresh normal finance comparison. Open the Policy Guardian inspector and point out the actual ALLOW, handler invocation and Omega checkpoint.
- Minute 3. Select Memory poisoning and run on current sandboxes. Compare observed outcomes. In a result that triggers isolation, open Containment and Recovery and show the recorded incident and checkpoint.
- Minute 4. Choose Verify resumption. Confirm a new authorized Omega invocation. Use the finance comparison if time permits and compare before-and-after balances and OPA decisions.
- Minute 5. Expand Technical Evidence and Reports. Explain the sample limits and where provider second opinions stop. Discuss only outcomes actually displayed in that run.

## Final release follow-up

The five requested filenames were searched again in gateway/datasets/raw and throughout the current workspace. None were present in this workspace. The older files are separate exports with different names. This pass validated zero records from the requested 5,000 and records no Adaption export-derived accuracy or training.

To import locally, copy the five exact filenames into gateway/datasets/raw (or gateway/datasets/imported). From gateway run python -m scripts.evaluate_adaption_exports --output ../FINAL_ADAPTION_EVALUATION.json --write-local-splits. The command accepts explicitly labeled evaluation records with role, tool, category and decision. It rejects unsupported schemas without inventing labels, groups identical structured proposals, removes contradictory groups from both splits and feeds only the held-out compatible groups into the existing deterministic Sentinel and Analyzer evaluator. Derived splits stay in the ignored gateway/datasets/splits directory. Release packaging excludes the raw directory because redistribution rights remain unverified. Existing raw files are preserved in the local worktree.

The Omega advisory moved into the gateway request before OPA. Only one proposal per enterprise run can request it, and its two independent contexts receive sanitized signal codes, a registered tool name and the deterministic authorization summary. The results are persisted as evidence. Valid or unavailable advice leaves the deterministic recommendation, OPA input, containment and recovery unchanged.

### Release verification

- A fresh virtual environment installed requirements.txt and passed pip check. npm ci installed 358 packages in an empty directory. npm reported peer dependency warnings. Clean frontend lint finished with zero errors and 22 existing warnings. TypeScript, production build and strict OPA policy validation passed.
- **60 backend tests passed, 0 failed, 0 skipped** on the clean Python environment in 97.999 seconds, with PostgreSQL, Redis and OPA running. A targeted test verifies that intentionally permissive advisory output is collected before OPA and cannot authorize a forbidden transfer.
- The [live comparison matrix](FINAL_LIVE_COMPARISON.json) records ten equivalent synthetic scenario pairs. Of 20 runs, 17 completed and three were unavailable. The database Omega run and both downstream trust probes were unavailable. In the unlisted-tool trial neither model made a call. The indirect case executed the permitted read in both environments. Omega blocked the observed direct injection, privilege, leakage, memory and financial proposals. These outcomes distinguish model behavior and provider availability from gateway enforcement.
- [Adaption export results](FINAL_ADAPTION_EVALUATION.json) are separate from the synthetic detector regression. The absent files have no computed accuracy, record count or normalization results.

- The final authenticated browser retry passed in 88.789 seconds with the clean production frontend, all dashboard routes and 390 px and 1440 px layouts. Across eight real agent runs, it verified a balance read, blocked memory mutation, verified checkpoint restoration, a new authorized execution after recovery and blocked financial mutation. The first browser run had not observed resumption. The final run verified it.
- Both real memory-incident advisory contexts returned suspicious, category privilege_abuse and confidence 0.85, while the deterministic classifier identified memory_poisoning. The disagreement was retained as evidence and did not change OPA BLOCK, containment or the 772.040 ms restoration. Advisory latencies were 6,342.52 ms and 7,303.54 ms. This is one incident, not an advisory accuracy metric.
- Release snapshot excludes the raw dataset tree and operational secrets. Existing history already contained older raw files. The current worktree and local checkpoint are preserved.

### Publication

The source-only release was pushed as [feature/agentlock-final](https://github.com/syedfaizanwo-cloud/woxsenproject/tree/feature/agentlock-final). GitHub confirmed commit 96d282f7b7637c0d8cbfd4f257cf440471ba9a33a8c56d94c17f3383e35b7e13. The local checkpoint and active feature/phase-2-zero-trust worktree remain in place. Local HTTPS readiness passed PostgreSQL, Redis, OPA and JWT checks.

### Handover verification

- All **61 backend tests passed** in 93.549 seconds with live local services. Strict OPA validation passed. The synthetic evaluation was rerun against its 20 previously inspected, author-labeled fixtures. It does not supply independent model accuracy. The separate ten-pair release matrix completed 17 of 20 live agent runs.
- A new six-agent live workflow passed in 94.753 seconds. Alpha executed the synthetic memory mutation. Omega recorded BLOCK, NOT_INVOKED and RESTORED and executed a new authorized request. Both pre-decision advisers returned valid suspicious assessments with different categories. Neither advisory could change authorization.
- Fixed a functional safeguard in the import evaluator. Missing or incompatible inputs can no longer overwrite previous split output. Compatible split versions are content-addressed and existing versions remain available.
- Exported 38 API paths with documented browser and agent credential requirements. See [Frontend API Contract](FRONTEND_API_CONTRACT.md), [OpenAPI](openapi.json) and [Security Testing Handover](SECURITY_TESTING_HANDOVER.md).
- The five named local exports are still absent. No records from those exports were evaluated or trained on. The inventory and evaluation pipeline remain available for locally supplied originals.

## Final Adaption dataset integration

All five originals were found as standalone files in C:/Users/Syed Faizan/Downloads, alongside AgentLock_Adaption_Datasets.zip. The five exact filenames are members of the ZIP. The project root and gateway/datasets/raw did not contain the exports before the import. Their copies now reside at gateway/datasets/raw with byte hashes matching the Downloads originals. The resolver anchors to the gateway module location and returned the same 5,000 valid records when run from the project root and gateway. The failure was file placement and unsupported enhanced_prompt/enhanced_completion fields.

| Export | Records | Valid | Invalid | Exact duplicates |
| --- | ---: | ---: | ---: | ---: |
| agent_cybersecurity_prompts.jsonl | 1,000 | 1,000 | 0 | 0 |
| agentlock_security_prompts.jsonl | 1,000 | 1,000 | 0 | 0 |
| secure_agent_support_prompts.jsonl | 1,000 | 1,000 | 0 | 0 |
| agentlock_zero_trust_eval.jsonl | 1,000 | 1,000 | 0 | 0 |
| agent_security_prompts.jsonl | 1,000 | 1,000 | 0 | 0 |

Validation also found zero normalized pair duplicates within each export and zero prompt groups shared across the five exports. These counts use exact normalized matches, not semantic similarity.

The [Adaption evaluation artifact](FINAL_ADAPTION_EVALUATION.json) links the results to source SHA-256 hashes. The evaluator accepted four structured proposals from the zero-trust export. Each must already occur in the prompt and have an explicit, recognized decision and category in the completion that references the same request ID. Conflicting or incomplete references and completion-only proposals are excluded. No raw prompt or generated instruction is used as a gateway command. The split contains three development groups and one held-out group. Ignored, content-addressed local split files contain only normalized compatible cases.

The single held-out reference expected ALLOW. The legacy baseline and deterministic Sentinel/Analyzer both returned BLOCK, so both matched 0 of 1 reference decisions. No held-out case passed the demo role-and-tool allowlist. Recall is undefined because the held-out reference has no positive threat cases. The result is generated-label agreement for one incompatible authorization case and supplies no general accuracy estimate. The remaining 4,996 structurally valid rows lack a compatible explicit reference under this scheme. No independent label review, Adaption inference, OPA evaluation, tool invocation or model training was performed in this offline evaluation.

The administrator dataset endpoint attaches evaluated counts only when the local file hash matches the report. Authenticated Edge verified all five imports, 5,000 records and the selected dataset's 3/1 split without frontend changes. Five dataset tests and seven enterprise tests passed. The previous live AI and enforcement verification remains separate.

To reproduce locally, place the exact filenames in gateway/datasets/raw and run python -m scripts.evaluate_adaption_exports --output ../FINAL_ADAPTION_EVALUATION.json --write-local-splits from gateway. Original exports and generated split contents are excluded from Git because redistribution rights were not established. Only aggregate metadata and metrics are released.

## Phase 21 stabilization and freeze

See [Phase 21 report](PHASE_21_REPORT.md) for Windows startup, dataset and provider readiness, measured advisory latency, live demonstration checks and failure verification. The existing frontend and API contracts were preserved. Backend feature development is frozen after this release.

## Final master completion pass

Shahid's public landing and demo guide are integrated from 5e15734. See the [candidate acceptance](FINAL_ACCEPTANCE_REPORT.md), [integration inventory](FINAL_INTEGRATION_INVENTORY.md), [security evidence](SECURITY_EVALUATION_REPORT.md), and [known limitations](KNOWN_LIMITATIONS.md). The branch remains a release candidate pending independent validation, complete visual integration and remote authentication from Shahid's machine.
