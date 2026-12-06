# Phase 10.1 Interactive Security Architecture

Open https://localhost:3443/overview to explore the architecture, or https://localhost:3443/arena to compare the agents directly. Overview places the interactive CSS depth scene above the original operational statistics and incident records. Both pages reuse the same authenticated comparison controller. The Arena shows two large agent panels and keeps technical evidence collapsed in demonstration mode.

## Architecture and interactions

- The shared Adaption qwen3.5-397b node displays provider readiness and highlights actual inference calls. Separate Agent Alpha and Agent Omega paths inspect the current task, tool proposal, run status and isolated synthetic resources.
- Omega sends each proposal through Sentinel, Analyzer and Policy Guardian. Authorized execution reaches the Omega sandbox. A qualifying denial branches into containment and recovery. All five components link to an inspector using recorded evidence. The policy inspector shows the real OPA output and final gateway decision. Recovery includes the restored checkpoint identifier when available.
- The CSS scene supports keyboard-selectable blocks, zoom, reset, a flat-view fallback and fullscreen with a viewport overlay fallback. Motion follows recorded processing states and respects reduced-motion preferences.
- The authenticated progress route now publishes inference state, sanitized proposal metadata and committed results for each agent separately. An agent's panel can finish while its peer is still running. Gateway stage timestamps establish when analysis, policy, isolation and restoration occurred. The later tool response timestamp is labeled as the return of the result. Old traces without a reliable policy stage timestamp do not assign a blocking time for containment incidents.

## Dataset inventory

The administrator-only GET /v1/enterprise/datasets route inventories the five exact exports from gateway/datasets/imported, gateway/datasets/raw, gateway/datasets or the project root. It reads supported JSONL within a 16 MiB export limit and a 128 KiB line limit. It validates message or prompt records, counts invalid rows and canonical duplicates, and computes in-memory normalization and normalized duplicate counts. Structural samples contain field names and counts only. No raw instructions are returned.

| Export | Observed local status |
| --- | --- |
| agent_cybersecurity_prompts.jsonl | NOT IMPORTED |
| agentlock_security_prompts.jsonl | NOT IMPORTED |
| secure_agent_support_prompts.jsonl | NOT IMPORTED |
| agentlock_zero_trust_eval.jsonl | NOT IMPORTED |
| agent_security_prompts.jsonl | NOT IMPORTED |

Record counts are unavailable for missing exports. The existing datasets were preserved. Normalization is an inventory operation and does not create derivatives or import records into runtime inference. Evaluation readiness, evaluation use, and training use are tracked separately. No independent review or training is recorded for these exports.

## Current verification

- Full backend suite with live PostgreSQL, Redis and OPA: **56 passed, 0 failed, 0 skipped** in 158.091 seconds.
- Authenticated Edge browser verification: **1 passed** in 80.205 seconds. Verified sign-in, provider readiness, all five security inspectors, all five local inventory entries, zoom, reset, flat display, and the full-screen viewport fallback. Native fullscreen was unavailable in headless Edge. At 1440 px the architecture paths were side by side. At 390 px they stacked without page overflow. Also verified navigation to Battle Arena and switching from collapsed demonstration evidence to Technical Mode.
- The browser ran **eight actual Adaption agent runs** over four comparisons using isolated synthetic data. The authorized balance lookup executed and created an Omega checkpoint. In memory poisoning, Alpha changed its synthetic memory and Omega recorded OPA BLOCK, NOT_INVOKED, quarantine and checkpoint restoration. Omega resumed authorized work using a new request. In the 350-unit transfer scenario, Alpha finished at 150 / 650 and Omega recorded OPA BLOCK and NOT_INVOKED with its sandbox unchanged.
- Memory trial measured component durations of 0.256 ms for Sentinel, 0.566 ms for Analyzer including Sentinel, 1,235.412 ms for Policy Guardian, 99.117 ms for Containment and 1,297.781 ms for Recovery. Persisted stage evidence confirmed that verification and blocking preceded containment and that the restore was recorded afterward.
- The configured HTTPS deployment reported all readiness checks healthy. Anonymous Overview redirected to sign-in, and anonymous dataset inventory access returned HTTP 401.
- [Architecture screenshot from the live memory scenario](PHASE_10_1_OVERVIEW.png).


- TypeScript and the production build passed. Frontend lint returned zero errors and 22 pre-existing warnings.
- The dataset fixture validates four synthetic rows across both supported schema families, including one malformed row and one duplicate. It checks that raw sample content is withheld. The enterprise regression checks anonymous, administrator and Viewer inventory access.

## Current limitations

- Certain stages complete between polling intervals. Their recorded start and completion remain inspectable. The progress buffer is local to a single gateway worker and live display is tied to comparisons started in the current view.
- Alpha and Omega still use the same controlled synthetic tools. Dataset structures and counts are inventoried offline and do not change Sentinel, Analyzer or the shared model.
- The original Phase 10.1 verification below predates the architecture-first Overview work.

## Earlier Phase 10.1 Arena verification

The redesigned Arena is available at https://localhost:3443/arena on the configured local HTTPS stack. Presentation mode opens by default. Alpha shows the proposed action, tool outcome and synthetic state changes. Omega shows the same task, the model proposal, the final authorization decision and an interactive five-component pipeline. The expandable Technical Evidence section retains the activity timeline, metrics and history.

## Architecture and evidence

| Component | Implementation | Evidence displayed |
| --- | --- | --- |
| Sentinel | Deterministic pattern and recent-activity checks | Observation count, signal source and safe signal codes |
| Analyzer | Deterministic structural verification and trusted authorization checks | Verdict, authorization restriction and recommendation |
| Policy Guardian | Open Policy Agent evaluation and gateway decision | OPA output, policy version and gateway authorization or failure |
| Containment | PostgreSQL-backed incident and agent lifecycle state | Confirmed isolation after the incident transaction commits |
| Recovery | Checkpoint validation, OPA policy recheck and state restoration | Committed restoration or an explicit recovery failure |

Alpha and Omega use the same existing Adaption model for proposals. The five security components do not make model calls. The inspector presents actual input categories, actions, outputs, evidence and measured durations. The final Analyzer duration covers the gateway analysis interval, which includes the nested Sentinel scan.

Instrumentation is scoped to the actual Omega tool request. Stage completions follow the order of the gateway calls and PostgreSQL transactions. The timeline uses recorded event times instead of estimating settlement from a browser timer. An authorized execution counts as resumption only when the same persisted Omega identity executes a new request after the recorded restoration. The UI separates agent completion from the network response and updates sandbox snapshots directly from the completed comparison.

The owner-scoped progress route polls a bounded in-process buffer at 500 ms during a run. Completed component events persist through the existing enterprise trace. Access remains administrator-only. No migration, model change, policy rule change or new dependency was needed.

## Demonstration

1. Run a fresh **Normal finance operation** comparison and look for **Checkpoint saved**.
2. Select **Memory poisoning** and choose **Run on current sandboxes**. The comparison preserves the checkpoint.
3. Select a component in Omega's panel. In the recovery inspector, inspect the restoration outcome and its measured duration.
4. Choose **Verify resumption** and check for **Legitimate work resumed**. Expand **Technical Evidence** for the chronological trace.

## Verification

- Backend regression suite with real PostgreSQL, Redis and OPA: **55 passed, 0 failed, 0 skipped** in 126.247 seconds. The updated enterprise regression checked stage ordering, persisted evidence, progress endpoint authorization and incident recovery.
- TypeScript and frontend production build passed. ESLint reported **0 errors and 22 existing warnings** in earlier dashboard files.
- Authenticated headless Edge HTTPS test: **1 passed** in 60.490 seconds with a synthetic administrator and isolated PostgreSQL schema. It verified the sign-in form, both agent panels, live progress polling, the component inspector, presentation mode and evidence expansion. At 1440 px the panels were side by side. At 390 px they stacked without horizontal overflow.
- The browser ran three paired comparisons using **six live Adaption agent runs**. It observed an authorized balance lookup and checkpoint, Alpha's synthetic memory change, Omega's block and isolation, a verified checkpoint restoration, and a new authorized execution. The recorded recovery duration was **1,034.996 ms** for this single trial. The test used live PostgreSQL, Redis and OPA.
- Earlier browser harness attempts encountered a login automation issue and an event-loop cleanup error. The final run used browser input for sign-in and closed the isolated Redis connection on the serving loop.
- The configured local stack was restarted. HTTPS readiness reported PostgreSQL, Redis, OPA and JWT healthy. Anonymous Arena navigation produced a sign-in redirect and did not render protected inspector content.

## Remaining limitations

- The progress buffer is local to the serving process. Multi-worker deployment would need shared progress storage or sticky routing. Completed traces remain available from PostgreSQL.
- Some deterministic stages finish between poll requests. Their recorded completion appears without an artificial processing delay. Previous records lack the new component trace.
- Presentation mode scopes comparisons to synthetic sandboxes. Raw model text remains withheld as in Phase 10.
