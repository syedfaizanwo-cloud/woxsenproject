# Hackathon presentation

### Slide 1 — AgentLock 2.0

Introduce the team and explain that the prototype protects tool-using agents.

### Slide 2 — The security problem

Show how untrusted text can influence a tool proposal that could change state.

### Slide 3 — Proposed solution

Explain why authorization sits outside the model and before execution.

### Slide 4 — System architecture

Trace the arrows from shared inference to separate sandboxes in PROJECT_ARCHITECTURE.md.

### Slide 5 — Alpha versus Omega

Point out the equivalent synthetic setup and the additional Omega controls.

### Slide 6 — Five security components

Explain the roles of Sentinel, Analyzer, Policy Guardian, Containment and Recovery.

### Slide 7 — Adaption and datasets

Show five imports and 40 reference cards. Explain that no model training occurred.

### Slide 8 — Live prevention

Inspect an actual policy decision and the recorded invocation field.

### Slide 9 — Containment and resumption

Show isolation, verified restoration and an authorized new request if observed.

### Slide 10 — Human review

Show reviewer attribution and decision-only approval.

### Slide 11 — Technology stack

Explain FastAPI, PostgreSQL, Redis, OPA, Next.js and Adaption responsibilities.

### Slide 12 — Measured evaluation

Report seven blocked proposals across eight live pairs and zero forbidden invocations in those observed cases.

### Slide 13 — Enterprise applications

Discuss potential finance, support and records workflows using the corresponding fictional fixtures.

### Slide 14 — Limits and next work

Cover independent review, provider quota, live scenario variability and production connector validation.

### Slide 15 — Conclusion

Restate the boundary between advisory inference and authoritative execution and invite inspection of the evidence.
