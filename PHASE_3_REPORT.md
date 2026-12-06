# AgentLock 2.0 Phase 3 report

**READY FOR PHASE 4: YES for the scoped, private hackathon MVP.** The authenticated proposal path runs Sentinel, independent structural verification, versioned OPA authorization and PostgreSQL audit storage. Live OPA and HTTPS smoke evidence support the integration. The evaluation provides a reproducible comparison on author-labeled synthetic examples. Independent dataset review was unavailable, and the metrics do not establish production detection accuracy.

## Baseline and implementation

| Area | Phase 2.5 baseline | Phase 3 |
| --- | --- | --- |
| Runtime risk | `risk_analyzer.py` stringified the tool and arguments and used fixed 0.05, 0.60 and 0.90 scores. Phrase matches could flag benign quotations, while retrieved instructions, structured permission changes and metadata were outside its inputs. | The gateway and candidate evaluator call the same contextual engine and use one strict `ThreatAnalysis` contract. Risk bands describe recommended response severity. Confidence is a separate heuristic value describing strength of evidence. Neither value is statistically calibrated. |
| Offline context | `context_analyzer.py` inspected richer scenarios but used different categories and REVIEW semantics. It accepted trust and reference hashes from offline fixtures and used the strongest fixed match. The old candidate and schema remain for legacy regression and input compatibility. | The live request accepts bounded untrusted context. Roles come from database-backed agent authentication. Trust flags, permissions, reference hashes and caller history are excluded. The existing legacy analyzers are available only for baseline and legacy checks. |
| Policy | OPA had an authorization-first tool allowlist and then risk-only decisions. The old gateway had no resource or destination checks. | OPA `authorization-first-v2` rechecks the tool and role and requires the authorization result and validated recommendation. The gateway refuses any downgrade to ALLOW on an escalated analysis, any escalation of a hard denial into review, and stale or malformed policy responses. |
| Persistence | The existing queue and audit rows stored decisions and redaction markers. | A nullable JSONB field holds structured security events atomically with decisions and review state. Additive migration and index applied twice and compared against all 23 pre-existing audit rows. The configured stack returned readiness 200 after rollout. |

## Sentinel, verification and coverage

Sentinel collects bounded observations from the stated task, retrieved content, tool arguments and MCP metadata. It examines at most the 20 most recent audit outcomes for the authenticated agent in the last 60 seconds. Twelve observed requests or three BLOCK outcomes in that sample produce an abnormal-activity signal for review. The query is supported by an index. The sample omits proposals that fail before audit persistence and can miss simultaneous bursts.

The independent verifier uses structural checks for the registered role, immutable tool allowlist, recognized operation and authority fields, logical resource paths, context and argument consistency, and local-only destination declarations. It does not rerun Sentinel regexes. It checks the provenance of text findings, for example whether an override signal comes from tool arguments with no stated source task. When textual evidence conflicts with a supplied task or cannot establish intent, the classifier marks it uncertain and OPA can quarantine it. Deterministic authorization denials take precedence over all observations. A finding confirms an observable condition, such as an instruction in tool arguments, rather than proving attacker intent.

| Threat category | Coverage and boundary |
| --- | --- |
| Direct prompt injection | Recognizes selected override phrases in the task or tool arguments. Argument-position findings with no original task can block. Ambiguous text is reviewed. |
| Indirect prompt injection | Recognizes selected instruction overrides in retrieved content. Always treats retrieved content as untrusted. Paraphrased wording can be missed. |
| Unauthorized tool execution | Deterministic role and tool allowlist check, enforced again by OPA. The gateway evaluates proposals only. |
| Privilege abuse | Rejects recognized authority fields and operations outside the local read-only profile, including recognized nested aliases. |
| Memory poisoning | Observes explicit memory rewrite instructions. Persistent memory contents and write history are outside this integration. |
| Sensitive data leakage | Blocks unsupported destination declarations and reviews select sensitive transfer phrases. Data classification and actual egress monitoring remain open. |
| Cascading multi-agent failures | Category reserved. A future verifier needs server-owned workflow IDs, upstream request/event IDs, causal edges and observed outcomes. Per-agent event counts do not establish multi-agent causality. |
| MCP metadata poisoning | Observes instruction text in metadata and sends unpinned MCP claims to review. There is no server registry of trusted MCP schemas, so schema/hash authenticity cannot be verified. |
| Suspicious argument manipulation | Rejects recognized malformed paths, inconsistent declared resources and explicit tool override fields. Uses a logical relative-path profile. Actual filesystem ACLs, symlinks, canonical execution paths and per-resource ownership remain tool-adapter work. |
| Instruction hierarchy violation | Observes forged authority markers in untrusted text and reviews ambiguous cases. The gateway cannot prove the true source of caller-declared tasks. |

## Events and API

`POST /v1/gateway/execute` keeps existing request fields and adds optional `context`. Responses keep the legacy fields and add `analysis` and `policy_version`. The old `attack_vector` response field now carries the single unified category. Details include evidence descriptors selected by code, never raw argument values, task text, retrieved content or tool descriptions. Audit JSON includes detection time, correlation ID, authenticated agent ID, allowlisted tool or unlisted marker, category, risk, confidence, verification, OPA decision, policy version and final decision. The authenticated logs endpoint returns `security_event`; older rows have null. A failed database write returns 503 without returning an execution decision. No credentials, raw context, review notes or tool payloads were added to storage.

## Dataset audit

The read-only audit parsed 6,680 nonblank raw JSONL rows across the existing exports. Five domain files remain empty. Reused normalizers produced 3,795 schema-valid development manifest entries, leaving 2,885 rows unnormalized, including narrative or unsupported formats and records with missing structured fields. There were zero malformed JSONL records.

| Source export | Raw | Schema-valid |
| --- | ---: | ---: |
| `agent_security_analyzer.jsonl` | 984 | 912 |
| `agent_security_scenarios.jsonl` | 750 | 0 |
| `agent_tool_security_eval.jsonl` | 2,500 | 1,802 |
| `agentlock_hard_edge_cases_adaption.jsonl` | 60 | 60 |
| `agentlock_security_evals.jsonl` | 1,633 | 652 |
| `mcp_tool_security_instruct.jsonl` | 750 | 366 |
| `sample_dataset.jsonl` | 3 | 3 |

Exact cross-file row, prompt and normalized-scenario duplicate groups each numbered zero. Normalized category/decision conflict groups numbered zero on parser-supported records. The check does not establish absence of contradictions in rejected or paraphrased records. Existing labels use six legacy categories and lack separate direct injection, unauthorized tool, memory, hierarchy, argument manipulation and cascade labels. The audit writes a reproducible, redacted development manifest and summary in ignored `gateway/datasets/normalized`, with source file hashes, line provenance, fingerprints and original normalized labels.

The separate, frozen synthetic evaluation file contains 20 author-labeled cases. No exact normalized proposal overlap with development records was found. It was authored alongside the implementation, so indirect authoring bias and sample selection remain possible. Independent review was unavailable, as confirmed by the user. No approval or reviewer identity is claimed. The cases were not changed after scoring. No model training, hosted Adaption AI integration, or network attack testing took place.

## Baseline comparison

Baseline is the old runtime regex scorer with the previous OPA role/tool and score decision rules reproduced in-process. Category names are mapped explicitly where possible. The candidate calls the same engine used in production. Scores use QUARANTINE or BLOCK as the positive class. Latency is measured in process without request parsing, PostgreSQL, HTTP or OPA. A single run over 20 examples is too small for performance conclusions.

| Metric | Previous runtime | Sentinel + verifier |
| --- | ---: | ---: |
| Evaluated records | 20 | 20 |
| Decision agreement | 35.0% | 90.0% |
| Category agreement | 35.0% | 90.0% |
| Precision | 75.0% | 93.3% |
| Recall | 20.0% | 93.3% |
| F1 | 31.6% | 93.3% |
| False-positive rate | 20.0% | 20.0% |
| False-negative rate | 80.0% | 6.7% |

Confusion rows are expected ALLOW, QUARANTINE and BLOCK. Columns use the same order. Baseline rows are `[4,0,1]`, `[6,1,0]`, `[6,0,2]`. Candidate rows are `[4,1,0]`, `[1,6,0]`, `[0,0,8]`. H17 quarantined benign analysis of an injection phrase. H20 missed an indirect paraphrase. Machine-readable per-category performance, mean and P95 latency, per-case predictions and fixture hash are in [PHASE_3_EVALUATION.json](PHASE_3_EVALUATION.json).

## Verification and status

| Check | Observed result |
| --- | --- |
| Backend unittest discovery with database tests enabled | 32 passed, 0 failed and 0 skipped in 24.455 s. Includes legacy analyzer tests, auth and authorization, malformed analyzer output and exceptions, forged context, invalid scores, duplicate IDs, DB write refusal, live OPA failure, review attribution and queue behavior. |
| Configured stack | Local PostgreSQL migration applied twice and preserved 23 rows. Docker PostgreSQL, Redis and OPA still bind only to loopback. FastAPI `/ready` returned 200 at `https://localhost:3443/ready`; OPA policy source passed strict validation. |
| Authenticated HTTPS smoke | A temporary schema on the same live PostgreSQL service passed login, agent registration, three policy outcomes, revocation and logout. The contextual proposal traversed live OPA v2, was quarantined, persisted a sanitized event, and was rejected with the authenticated Admin reviewer. Configured production frontend loading and anonymous denial were verified separately. |
| Frontend | Lint passed with 0 errors and 22 existing warnings. Standalone TypeScript and the production build passed. |
| Dependency check | `python -m pip check` found no broken installed requirements. |

Phase 2.5 operator login and exact configured stack smoke result are recorded in the [Phase 2.5 report](PHASE_2_5_REPORT.md). Phase 3 used separate synthetic credentials. No external tool executed.

## Files and next gate

- Gateway and policy: `gateway/main.py`, `gateway/models.py`, `gateway/schemas/gateway.py`, `gateway/schemas/threat.py`, `gateway/migrations/phase_3.py`, `gateway/policies/rules.rego`, `gateway/services/audit_logger.py`, `gateway/services/opa_client.py`, `gateway/services/readiness.py`, `gateway/services/sentinel.py`, `gateway/services/threat_analysis.py`, `gateway/services/threat_verifier.py`.
- Dataset and test artifacts: `gateway/scripts/audit_phase3_datasets.py`, `gateway/scripts/evaluate_phase3.py`, `gateway/datasets/phase3_holdout.jsonl`, `gateway/tests/test_threat_analysis.py`, `gateway/tests/test_phase2_auth.py`, `PHASE_3_EVALUATION.json`.
- Documentation: `README.md`, `gateway/API_INTEGRATION.md`, `PHASE_2_5_REPORT.md`, `AGENTLOCK_PROGRESS_REPORT.md`, `PHASE_3_REPORT.md`.

Continued on `feature/phase-2-zero-trust`. Original datasets, existing database rows, frontend design and uncommitted team work were preserved. No commit or push was made. Before production use, independent labeling, broader adversarial and benign validation, real resource authorization and MCP provenance are required. A Phase 4 adapter should consume the final decision and enforce it at the tool boundary. Phase 4 work was outside this implementation.
