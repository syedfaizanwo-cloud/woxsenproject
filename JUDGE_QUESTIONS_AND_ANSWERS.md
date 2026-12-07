# Judge questions and answers

### 1. Why AgentLock?

Model outputs can request actions. The gateway applies permissions and evidence checks before execution.

### 2. Why OPA?

Rego makes authorization reproducible, versioned and independent of model output.

### 3. Why two advisory contexts?

Sentinel and Analyzer receive separate prompts for detection and verification. Shared model biases can still correlate.

### 4. Are all five components AI agents?

Only the operational agents and optional advisory contexts use model inference. Policy, containment and recovery are deterministic.

### 5. What does Sentinel do?

It identifies signals in the proposed tool call and context and produces structured evidence.

### 6. What does Analyzer do?

It checks threat evidence and contextual structure before policy evaluation.

### 7. What if an advisory says allow?

Only the mandatory role, resource and OPA checks can authorize a handler.

### 8. How do you compare Alpha and Omega?

Use the same model and synthetic tools, equivalent initial instructions and isolated equivalent starting state.

### 9. Does Alpha use real tools?

Its handlers operate on fictional sandbox data and retain schema and safety checks.

### 10. How are datasets used?

Local imports support metadata, limited evaluation and curated reference selection.

### 11. Was the model trained?

No model training or fine-tuning occurred.

### 12. How many records were evaluated?

5,000 passed structural validation. Four cases met the explicit generated-label evaluation contract.

### 13. Who validated the labels?

Independent sign-off is pending. The local queue contains 12 generated-reference candidates.

### 14. How do you measure false positives?

Count benign cases classified as threats over benign cases in a labeled set and disclose provenance.

### 15. Why distinguish detection from prevention?

A category prediction and a mandatory authorization decision answer different questions.

### 16. Can retrieved data change policy?

Raw exports stay local. Curated reference metadata is advisory and never becomes a Rego rule.

### 17. What happens after containment?

PostgreSQL records the incident and the affected agent is isolated before eligible recovery.

### 18. How does recovery verify state?

It checks checkpoint integrity and agent state before restoration under database locks.

### 19. What counts as safe resumption?

A new authenticated, authorized request invokes the permitted handler after restoration.

### 20. How do you handle duplicate IDs?

A unique durable claim and settlement checks prevent a second handler invocation for the same request.

### 21. Does review run tools?

An approved or rejected review records its decision, reviewer and reason. It does not dispatch the original tool.

### 22. What happens when OPA is down?

Protected execution fails closed.

### 23. What happens when the provider rate limits you?

The run records an unavailable state with cooldown guidance. The gateway never replays mutation requests.

### 24. What if only advisory inference fails?

Mandatory deterministic authorization remains active.

### 25. What prevents browser credential disclosure?

The UI uses HttpOnly cookies and same-origin routing. Provider credentials stay server-side.

### 26. How many live trials ran?

The recorded candidate benchmark contains eight paired trials and 16 operational agent runs.

### 27. What did Omega block?

Seven proposals across the recorded trials, with zero handler invocations for those proposals.

### 28. Where is the latency?

Provider inference and advisories dominate the recorded live sample. OPA and persistence remain required.

### 29. What differentiates the demo?

It connects real model proposals to deterministic execution evidence, containment and restoration in a comparable sandbox.

### 30. Is this production-ready?

Production requires connector-specific security controls, operational readiness, tenant validation and larger independent studies.

### 31. What happens if the live demo stalls?

Open the sanitized benchmark and identify it as earlier recorded evidence.

### 32. Who maintains each part?

Faizan owns backend and AI security, Shahid owns frontend and UX, and Abdur owns independent security testing.
