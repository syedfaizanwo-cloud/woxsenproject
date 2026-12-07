# Final integration inventory

| Component | Source | Status and coverage | Remaining work |
| --- | --- | --- | --- |
| Gateway, live Arena and architecture | feature/agentlock-final f538daa via submission c131f5b | Existing integrated implementation, tested with local OPA and persisted synthetic runs | Independent acceptance |
| Landing page and demo links | feature/frontend-backend-integration 5e15734 | Shahid's landing page integrated. Build generated the route | Joint design sign-off and remaining dashboard-specific design comparison |
| Dashboard visual baseline | shahid-frontend ed9c5fa and submission c131f5b | Existing visual shell and all live views retained | Reconcile route-by-route visual differences with Shahid |
| Abdur's prior development | attack-engine-simulator 5c49771 | Fetched older simulator development branch | Independent findings and label sign-off artifact missing |
| Imported references | Local ignored imports and index | Five exports, 5,000 valid records, 40 references, eight concepts | 12 review slots pending |
| Reliability changes | Submission candidate | No rapid provider retry on HTTP 429. One transient retry for read-only OPA queries with identical version checks | Underlying intermittent OPA failure remains uncertain |
