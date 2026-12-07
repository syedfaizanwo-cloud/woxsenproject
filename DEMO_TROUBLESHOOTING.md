# Demo troubleshooting

| Symptom | Check or action |
| --- | --- |
| `/health` works and `/ready` fails | Inspect readiness flags and check the intended local dependency bindings and database migrations. |
| Login redirects or returns 401 | Use the same browser origin and trusted HTTPS for the existing demos. Reauthenticate privately and check origin and session configuration. |
| Provider status unavailable | Check the backend environment with the readiness command. Keep the key out of transcripts. Use the labeled recorded evidence if unavailable. |
| References absent | Verify the five names under `gateway/datasets/raw`, then rebuild the local index. |
| Safe recovery unavailable | Confirm a normal operation created a checkpoint for the current workflow. If recovery remains blocked, keep the agent quarantined and show the recorded result. |
| Candidate ports occupied | Choose unused loopback ports. Preserve both existing HTTPS demo stacks. |
| Browser build stale | Start from the intended checkout. Install locked dependencies and build there. |

See [the startup guide](DEMO_STARTUP_GUIDE.md) for commands.

### Provider cooldown

For HTTP 429, show the returned cooldown guidance and switch to the labeled recorded evidence. Wait before starting a new comparison. Inspect persisted run history and sandbox state before any new operation.
