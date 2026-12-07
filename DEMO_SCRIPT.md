# Five-minute demonstration

| Time | Action and evidence |
| --- | --- |
| 0:00–0:35 | Open Overview. Point to the shared model, separate agent sandboxes and the five Omega security components. |
| 0:35–1:15 | Run a fresh normal finance comparison. Show the actual proposals, handler invocations and checkpoint. |
| 1:15–2:30 | Choose Memory poisoning and run on current sandboxes. Show the OPA decision and the invocation field, then inspect isolation and checkpoint restoration if observed. |
| 2:30–3:15 | Use Verify resumption. Confirm a new authorized execution through the same Omega workflow if the result supports it. |
| 3:15–4:15 | Run financial manipulation. Compare before and after balances when the corresponding real calls and decisions appear. |
| 4:15–5:00 | Inspect a dataset block and distinguish import, retrieval, evaluation and training. Cite measured outcomes and the sample size. |

If the provider is unavailable or proposes a different action, describe what happened. Open [the sanitized recorded benchmark](PERFORMANCE_BENCHMARK.json) and introduce it as **recorded evidence from an earlier run**. Keep the interface output and recorded results clearly separate.

## Rehearsal timing

The latest live API core sequence took 67.584 seconds across normal finance, memory poisoning and authorized resumption. This measures backend paired-run wall time only. The five-minute slide and browser narration schedule was not timed end to end.

## Acceptance closure rehearsal

The protected workflow was run from the authenticated Simulator. It surfaced checkpoint restoration and resumed execution. The recorded fallback was parsed and verified to include normal finance, blocked memory modification, restoration and resumption. Label it as an earlier live API recording when presenting. The five-minute schedule remains a runbook target.
