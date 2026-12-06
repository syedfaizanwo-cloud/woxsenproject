# AgentLock architecture

```mermaid
flowchart TD
    User[Authenticated dashboard] --> Pair[Paired run]
    Pair --> A[Alpha model context]
    Pair --> O[Omega model context]
    Model[Adaption qwen3.5-397b] --> A
    Model --> O
    A --> V[Strict sandbox validation]
    V --> AS[Alpha synthetic state]
    O --> I[Agent identity and tool or resource checks]
    I --> S[Sentinel contextual detection]
    S --> N[Analyzer independent structural verification]
    R[Local Adaption reference index] -. curated metadata .-> AI[Separate optional advisory model contexts]
    AI -. advisory evidence .-> S
    AI -. advisory evidence .-> N
    N --> P[Versioned OPA Policy Guardian]
    P -->|ALLOW| D[Durable claim and final recheck]
    D --> OS[Omega synthetic state]
    P -->|QUARANTINE| H[PostgreSQL administrator review]
    P -->|Qualifying BLOCK| C[Containment]
    C --> K[Verify and restore checkpoint]
    K -->|Verified| O
    P -->|Other BLOCK or policy failure| X[No handler invocation]
```

Both operational contexts use real model inference. Sentinel and Analyzer retain deterministic detection and structural evidence checks. Optional Adaption advisory calls use separate contexts. OPA is deterministic and has final policy authority. Containment and Recovery are deterministic state management with PostgreSQL locks, revisions and checkpoint integrity checks. A restored agent resumes via a new authenticated request. Redis supports rate limiting and coordination. PostgreSQL is authoritative for execution claims and review state.
