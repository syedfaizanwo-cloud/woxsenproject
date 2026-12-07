# Team connectivity

The main demo uses https://localhost:3443 and the isolated test uses https://localhost:13443. Both were reachable locally with the trusted local CA. PostgreSQL, Redis and OPA listen on IPv4 loopback only.

A gateway listener exists at 192.168.0.131:8000. Host-side HTTP health and readiness probes timed out. Remote authenticated access is BLOCKED pending a trusted private HTTPS route and confirmation from Shahid's machine. The LAN HTTP address is for unauthenticated connectivity diagnostics only.

Use the isolated test account on the existing HTTPS environment. The account is provisioned privately. Follow the [same-origin API contract](FRONTEND_API_CONTRACT.md) and exact-origin settings. Keep private credentials and the local CA outside Git. No firewall, profile, VPN or service changes were made in this pass.
