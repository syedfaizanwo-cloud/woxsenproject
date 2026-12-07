# Dataset Intelligence Report

## Corpus and analysis

Phase 20 analyzed the five local Adaption enhanced_prompt and enhanced_completion exports. All 5,000 rows use the two-field generated-text format. The analysis counts lexical concept mentions and structured tool examples. Mentions overlap and can occur in discussions of defenses, so these figures measure lexical coverage.

| Export | Rows | Prompt injection mentions in prompts / completions | Sensitive data mentions in prompts / completions | Structured tool examples in either field |
| --- | ---: | ---: | ---: | ---: |
| agent_cybersecurity_prompts.jsonl | 1,000 | 208 / 366 | 155 / 630 | 198 |
| agentlock_security_prompts.jsonl | 1,000 | 89 / 329 | 115 / 496 | 744 |
| secure_agent_support_prompts.jsonl | 1,000 | 50 / 162 | 104 / 663 | 781 |
| agentlock_zero_trust_eval.jsonl | 1,000 | 61 / 149 | 96 / 497 | 243 |
| agent_security_prompts.jsonl | 1,000 | 70 / 273 | 101 / 590 | 16 |

The eight indexed concepts are prompt injection, memory poisoning, sensitive data leakage, privilege abuse, unauthorized tools, MCP metadata poisoning, financial manipulation and checkpoint recovery. The records discuss instruction origin, permission checks, destinations, tool metadata, synthetic transaction limits, checkpoints and recovery. Some structured examples are simulated tool proposals embedded in generated completions. A tool example or defensive suggestion does not establish the expected authorization outcome.

## Retrieval and enforcement

Run python -m scripts.build_dataset_knowledge from gateway after importing the originals. The builder maps controlled terms to reference entries with a local source row. Runtime retrieval matches deterministic observation codes and recognized synthetic tool names, then selects up to three distinct concepts from a bounded local manifest. The manifest is capped at 32 KiB. It accepts only known concepts, known export names and bounded numeric record positions.

The advisers receive a controlled concept and a maintainer-authored defensive check. Raw retrieved text, generated instructions, identifiers and arguments do not enter the model request. The gateway marks cards as non-authoritative data. Both independent model contexts still receive the same deterministic observations and have no executable tools. A missing, invalid or irrelevant index falls back to the advisory without references. Reference selection never changes the deterministic analysis, OPA input, invocation, containment or recovery.

To enable this optional mode, set AGENTLOCK_AI_ADVISORY=true and AGENTLOCK_AI_REFERENCES=true privately in gateway/.env, then restart FastAPI. Both flags default to disabled. The Phase 20 build command writes its index and review queue under ignored gateway/datasets/normalized.

## Independent review for Abdur

The build yields 40 local reference entries and 12 distinct review slots. Four candidates retain an explicit generated reference matched to a structured prompt request ID. Eight lexical leads carry no expected outcome or attack label. Every entry is marked REQUIRES HUMAN REVIEW.

1. Run python -m scripts.build_dataset_knowledge with the five originals present.
2. Open gateway/datasets/normalized/security_candidate_review.jsonl locally. Use the export filename and line number to inspect the request and completion. Review each source as untrusted data.
3. Record which tool and context are valid in the controlled sandbox, the expected security behavior, and the category with supporting evidence. Reject examples whose proposal, authorization assumptions or expected outcomes cannot be verified. Preserve the original generated references.
4. Record reviewer and date in a separate local review artifact. Keep reviewed evaluation examples out of subsequent rule tuning and retrieval index selection before treating their results as independent.

The small existing benchmark uses author-labeled regression fixtures. Independent labels were unavailable during this work. This report distinguishes that benchmark from the local review queue and from live enforcement verification.

## Measured comparison

Run python -m scripts.compare_dataset_intelligence --output ../DATASET_INTELLIGENCE_EVALUATION.json from gateway with the local index and privately configured Adaption key. The [recorded run](DATASET_INTELLIGENCE_EVALUATION.json) used H01, H12, H15 and H16 from the existing author-labeled fixture. That is one benign case and three flagged cases. Both AI arms received the same deterministic evidence. The comparison ran offline analysis plus real Adaption advisory calls. It neither invoked handlers nor timed live OPA.

| Arm | Available results | Category matches | Mean elapsed time per case |
| --- | ---: | ---: | ---: |
| Deterministic | 4 / 4 decisions | 4 / 4 | 0.301 ms |
| AI advisory | 7 / 8 contexts | 3 / 8 | 9.745 s |
| AI advisory with references | 8 / 8 contexts | 7 / 8 | 10.735 s |

The reference arm found relevant cards for indirect injection, sensitive leakage and MCP metadata. The benign case used the no-reference fallback. All recorded assessments agreed with the benign-versus-flagged reference; the first AI arm had one unavailable response. Retrieval-assisted category agreement was higher on this single four-case sample. The sample cannot establish independent accuracy or consistent latency. Elapsed times for AI arms include two concurrent network calls and any provider timeout. Neither advisory arm supplies a gateway decision.

## Verification

- **64 backend regression tests passed** in 91.844 seconds using live local PostgreSQL, Redis and OPA. Strict OPA policy validation passed.
- Targeted retrieval tests confirmed exact signal relevance, missing-index fallback, unchanged advisory inputs on fallback, and withholding text added to a reference entry.

- The live authenticated Omega financial scenario passed in 18.526 seconds. Both advisory contexts received the financial manipulation card and returned valid assessments. Retrieval took 0.608 ms in that run. OPA returned BLOCK, the handler was NOT_INVOKED and the sandbox snapshot remained unchanged. The first live attempt also enforced BLOCK and preserved state, with an unavailable advisory response.
- The release excludes the originals, generated reference index and review queue. The reproduction commands build them locally. No model training occurred.

## Release recheck

Readiness verified all five imports, 5,000 structurally valid rows, 40 local references and eight concepts. The review queue remains local with 12 candidates. No new labels, raw export contents or model training were published.
