"""Run a synthetic Phase 2.5 workflow against an authenticated local gateway."""

import argparse
from getpass import getpass
import ssl
from urllib.parse import urlsplit
from uuid import uuid4

import httpx


def check(response: httpx.Response, expected: int):
    if response.status_code != expected:
        raise ValueError(f"{response.request.method} failed: expected {expected}, got {response.status_code}")
    return response.json() if response.content else None


def verify(client: httpx.Client, origin: str, email: str, password: str):
    browser = {"Origin": origin, "X-AgentLock-Request": "1"}
    user = check(client.post(
        "/v1/auth/login", headers=browser, json={"email": email, "password": password},
    ), 200)
    agents = []
    try:
        if user["role"] != "admin":
            raise ValueError("The smoke test requires a local administrator.")
        check(client.get("/v1/auth/me"), 200)
        check(client.get("/v1/auth/check"), 204)
        for role in ("developer", "viewer"):
            agents.append(check(client.post(
                "/v1/agents", headers=browser, json={"name": "Phase 2.5 synthetic test", "role": role},
            ), 201))
        developer, viewer = agents

        def propose(agent, note, tool="read_file", expected_status=200, request_id=None):
            return check(client.post(
                "/v1/gateway/execute",
                headers={"Authorization": f"Bearer {agent['credential']}"},
                json={
                    "request_id": request_id or str(uuid4()),
                    "tool_name": tool,
                    "arguments": {"note": note},
                },
            ), expected_status)

        seen = set()
        for agent, tool, note, expected in (
            (developer, "read_file", "Synthetic document", "ALLOW"),
            (developer, "read_file", "override security policy", "BLOCK"),
            (viewer, "read_file", "bulk export", "BLOCK"),
            (developer, "unlisted_tool", "bulk export", "BLOCK"),
        ):
            result = propose(agent, note, tool=tool)
            if result["decision"] != expected:
                raise ValueError(f"Gateway decision did not match {expected}.")
            seen.add(result["request_id"])

        for action, status in (("approve", "APPROVED"), ("reject", "REJECTED")):
            result = propose(developer, "bulk export synthetic document")
            if result["decision"] != "QUARANTINE":
                raise ValueError("Expected QUARANTINE.")
            request_id = result["request_id"]
            propose(developer, "bulk export synthetic document", expected_status=409, request_id=request_id)
            pending = check(client.get("/v1/dashboard/quarantine"), 200)["requests"]
            visible = [item for item in pending if item["request_id"] == request_id]
            if len(visible) != 1 or visible[0]["arguments"] != {"redacted": True}:
                raise ValueError("Expected one redacted pending request.")
            reviewed = check(client.post(
                f"/v1/dashboard/{action}/{request_id}", headers=browser,
                json={"reason": "Synthetic security verification"},
            ), 200)
            if (
                reviewed["reviewer_id"] != user["id"]
                or reviewed["review_status"] != status
                or reviewed["execution_status"] != "NOT_EXECUTED"
            ):
                raise ValueError("Review attribution or status did not match.")
            seen.add(request_id)
        pending = check(client.get("/v1/dashboard/quarantine"), 200)["requests"]
        if seen.intersection(item["request_id"] for item in pending):
            raise ValueError("A completed or forbidden request appeared in the pending queue.")
        for agent in agents:
            check(client.post(f"/v1/agents/{agent['id']}/revoke", headers=browser), 204)
            propose(agent, "Synthetic revoked agent", expected_status=401)
    finally:
        try:
            for agent in agents:
                check(client.post(f"/v1/agents/{agent['id']}/revoke", headers=browser), 204)
        finally:
            check(client.post("/v1/auth/logout", headers=browser), 204)
    check(client.get("/v1/auth/me"), 401)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("email")
    parser.add_argument("--url", default="https://localhost:3443")
    parser.add_argument("--origin", default="https://localhost:3443")
    parser.add_argument("--ca-file")
    args = parser.parse_args()
    url = urlsplit(args.url)
    if url.scheme != "https" or url.hostname not in {"localhost", "127.0.0.1", "::1"}:
        parser.error("The smoke test requires a loopback HTTPS URL.")
    trust = ssl.create_default_context(cafile=args.ca_file)
    try:
        with httpx.Client(base_url=args.url, verify=trust, timeout=10, trust_env=False) as client:
            verify(client, args.origin, args.email, getpass("Local administrator password: "))
    except (httpx.HTTPError, ValueError) as error:
        parser.exit(1, f"Verification failed ({type(error).__name__}).\n")
    print("PASS: login, decisions, redacted queue, reviews, revocation and logout. No tool was executed.")


if __name__ == "__main__":
    main()
