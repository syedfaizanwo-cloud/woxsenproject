# API compatibility

Generated OpenAPI is byte-identical to the backend release snapshot. The Overview query now obtains decisions, pending reviews and executed counts in one grouped query while retaining existing fields, defaults and authentication. Non-finite model-generated arguments are rejected before transport, with the existing rejected argument trace shape.

Frontend integration continues through the existing same-origin `/v1` proxy, `/health`, and `/ready`. Use [the frontend contract](FRONTEND_API_CONTRACT.md) and [OpenAPI](openapi.json) for exact paths and request bodies. Browser sessions use HttpOnly cookies and the configured origin and request-header checks on mutations. Human approvals and rejections remain decision-only. The proposed teammate integration branch was unavailable, so compatibility with any unpublished changes is BLOCKED.
