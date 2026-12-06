"""Export the generated API schema with the gateway's manual auth requirements."""
import json
from pathlib import Path
import sys

from main import app


def contract():
    schema = app.openapi()
    security = {
        "BrowserAccess": {"type": "apiKey", "in": "cookie", "name": "__Host-agentlock_access"},
        "BrowserRefresh": {"type": "apiKey", "in": "cookie", "name": "__Host-agentlock_refresh"},
        "AgentBearer": {"type": "http", "scheme": "bearer", "description": "Registered synthetic agent credential."},
    }
    schema.setdefault("components", {}).setdefault("securitySchemes", {}).update(security)
    public = {"/", "/health", "/ready", "/v1/auth/login"}
    agent = {"/v1/gateway/execute", "/v1/recovery/self"}
    browser_post = {"name": "X-AgentLock-Request", "in": "header", "required": True,
                    "schema": {"type": "string", "const": "1"},
                    "description": "Browser Origin must also match AUTH_ALLOWED_ORIGINS."}
    for path, operations in schema["paths"].items():
        for method in ("get", "post", "put", "patch", "delete"):
            operation = operations.get(method)
            if operation is None:
                continue
            if path in public:
                operation["security"] = []
            elif path in agent:
                operation["security"] = [{"AgentBearer": []}]
            elif path == "/v1/auth/refresh":
                operation["security"] = [{"BrowserRefresh": []}]
            elif path == "/v1/auth/check":
                operation["security"] = [{"BrowserAccess": []}, {"BrowserRefresh": []}]
            elif path == "/v1/auth/logout":
                operation["security"] = [{}, {"BrowserAccess": []}, {"BrowserRefresh": []}]
            else:
                operation["security"] = [{"BrowserAccess": []}]
            if path.startswith(("/v1/enterprise/", "/v1/recovery/", "/v1/agents")) and path not in agent or path in {
                "/v1/demo/run", "/v1/dashboard/quarantine", "/v1/dashboard/approve/{request_id}",
                "/v1/dashboard/reject/{request_id}",
            }:
                operation["x-roles"] = ["admin"]
            if method == "post" and path not in agent:
                operation.setdefault("parameters", []).append(browser_post.copy())
    return schema


if __name__ == "__main__":
    output = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[2] / "openapi.json"
    output.write_text(json.dumps(contract(), indent=2, sort_keys=True) + "\n", encoding="utf-8")
