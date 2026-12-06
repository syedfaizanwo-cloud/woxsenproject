# AgentLock 2.0 Phase 5 report

## Lifecycle and containment

PostgreSQL now stores ACTIVE, QUARANTINED, RECOVERING or DISABLED for every registered agent, with a revision, last incident ID and transition timestamp. Allowed transitions are ACTIVE to QUARANTINED or DISABLED, QUARANTINED to RECOVERING or DISABLED, and RECOVERING to ACTIVE or QUARANTINED. DISABLED is terminal in this MVP. Revoking a credential remains a separate operation. A lifecycle-disabled credential can authenticate to read status if it has not been revoked.

Per-request policy and registry denials continue to block only the proposal. Agent-wide isolation requires a confirmed high-risk analyzer result and a valid OPA BLOCK. Containment and the triggering audit record commit together. A trusted Admin-created linear workflow propagates containment downstream to at most seven agents; agents outside the membership are unaffected. The gateway checks state at intake and under the existing agent row lock before dispatch. The durable claim also carries the intake revision through to settlement, so a claim from an older generation cannot execute even after the agent is ACTIVE again. A handler that already holds the lock can complete before containment acquires it.

## Checkpoints and restoration

Successful verified synthetic tool results advance the enrolled workflow's progress and update a closed-set memory marker. Workflow state, checkpoint, and successful execution evidence commit together. The checkpoint contains server-owned agent and workflow IDs, progress, memory enum, schema version, lifecycle revision, timestamp, and a domain-separated HMAC fingerprint. No credentials, raw proposals, or mock result bodies enter checkpoint storage.

The source agent gets one scheduled automatic recovery after containment commits. The service selects a checkpoint from the incident's pre-containment revision, checks ownership, time, schema, safe-state invariants, and integrity, and checks live OPA before restoring. It writes the actual workflow state, reads it back, and commits ACTIVE only if verification passes. Otherwise it leaves the agent quarantined. Recovery records use safe outcome codes, timing, checkpoint references, and authenticated Admin IDs when applicable. Downstream members stay quarantined until a separate Admin intervention. Recovery checks that their registered predecessor is available. Approval remains decision-only.

An incident has at most two completed attempts, including the one scheduled attempt for the source. Admin retries require the current revision and incident ID. Missing or unusable checkpoints require intervention and cannot be bypassed by forcing ACTIVE. If no eligible checkpoint exists, the operator can leave the agent isolated or disable it. A new request ID through the unchanged authenticated gateway is required for legitimate work. Existing claims are never replayed by recovery.

## Measured verification

The single final backend regression run used live local PostgreSQL, Redis and OPA with isolated synthetic data. **46 passed, 0 failed, 0 skipped** in 108.710 seconds, including all 41 previous tests. The earlier targeted recovery tests and separate prior-revision claim test passed. The deployed gateway returned readiness 200 after restart, with all dependency checks true.

| Measurement | Observed result |
| --- | --- |
| Containment time | 696.9 ms from submitting the blocked proposal to observing post-commit quarantine. One instrumented end-to-end trial. |
| Recovery duration | 714.8 ms including the recovery commit for that same trial. The persisted pre-commit timing was 677.9 ms. |
| Successful restorations | 2 synthetic positive-path trials restored eligible checkpoints. |
| Deliberate failure-condition trials | 8 of 8 failed closed. Cases exercised missing, corrupt, incompatible, wrong-owner or stale checkpoints, revocation, and an injected policy refusal. |
| Checkpoint integrity | The main workflow restored a correctly signed checkpoint. Corrupted, missing, incompatible, wrong-owner and stale checkpoints were rejected. |
| Dispatch during quarantine or from a prior lifecycle revision | 0 handler invocations. Previous request ID replay also invoked zero handlers. |
| Actual workflow resumption | 1 measured. The source executed a read, checkpointed progress 1, was placed in synthetic compromised progress 99, and was isolated by a confirmed proposal. Recovery restored progress 1 and the `read_file` marker. A fresh authorized search invoked its handler and advanced progress to 2. |
| Dependency behavior | The enrolled downstream agent was isolated with zero handler invocations. An unrelated agent remained ACTIVE and executed. The triggering incident and audit evidence remained in PostgreSQL. |

See [machine-readable results](PHASE_5_EVALUATION.json). The timings cover the controlled test environment and are not latency targets.

## Deployment and interface

Applied the additive migration twice to the configured local PostgreSQL database and matched all 23 pre-existing audit rows before and after. The [API integration guide](gateway/API_INTEGRATION.md#phase-5-lifecycle-and-recovery) documents Shahid's lifecycle, incident, checkpoint and recovery views, plus Abdur's synthetic scenario flow. No frontend files were changed in Phase 5, so the frontend was not rebuilt for this verification.

Changed application files include `gateway/auth_models.py`, `gateway/recovery_models.py`, `gateway/recovery_routes.py`, `gateway/migrations/phase_5.py`, `gateway/main.py`, `gateway/schemas/gateway.py`, `gateway/schemas/execution.py`, and `gateway/services/{audit_logger,execution,readiness,recovery,review_service}.py`. The tests preserve the prior assertions. Two earlier fixtures now use a distinct attacking agent to account for its new lifecycle containment.

## Limitations

- Containment only governs the controlled gateway; it cannot cancel an in-flight handler or intercept an external agent framework. The workflow registry models bounded linear dependencies, not a general workflow graph.
- Automatic recovery is an in-process post-commit job. A crash before it runs leaves the durable quarantine in place and requires an Admin retry. RECOVERING is transactional, and failed database commits leave the previous quarantined state. There is no distributed scheduler or automatic replay.
- HMAC validation assumes the deployment signing key remains trustworthy. Key rotation invalidates prior checkpoint signatures under the current design. There is no retention policy yet for accumulated checkpoints and incidents.
- Test fixtures inject a synthetic compromised state to demonstrate that restoration rewrites stored progress and memory. The mechanism has no production memory connector.

**READY FOR PHASE 6: YES for the controlled synthetic MVP.** Isolation, persisted-state restoration and a fresh authenticated resumption were demonstrated against live local services. No external tool or Phase 6 work was started.
