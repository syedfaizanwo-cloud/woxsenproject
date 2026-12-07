import os

import httpx
from dotenv import load_dotenv

load_dotenv()

OPA_URL = os.getenv("OPA_URL", "http://localhost:8181")
POLICY_VERSION = "authorization-first-v2"
ENTERPRISE_POLICY_VERSION = "enterprise-authorization-v1"


async def evaluate_policy(policy_input: dict, client: httpx.AsyncClient | None = None) -> str:
    """Read the current policy decision, failing closed on a contract mismatch."""
    if client is None:
        async with httpx.AsyncClient(timeout=5.0, trust_env=False) as local_client:
            return await evaluate_policy(policy_input, local_client)
    enterprise = policy_input.get("profile") == "enterprise"
    route = "enterprise_evaluation" if enterprise else "evaluation"
    version = ENTERPRISE_POLICY_VERSION if enterprise else POLICY_VERSION
    endpoint = f"{OPA_URL.rstrip('/')}/v1/data/agentlock/{route}"
    try:
        response = await client.post(endpoint, json={"input": policy_input})
    except (httpx.TimeoutException, httpx.NetworkError):
        # Policy evaluation is read-only. Retry the same input once. The
        # response still has to satisfy the current versioned contract.
        response = await client.post(endpoint, json={"input": policy_input})
    response.raise_for_status()

    result = response.json().get("result")
    if not isinstance(result, dict) or result.get("version") != version:
        raise ValueError("OPA policy contract is unavailable.")
    decision = result.get("decision")
    if decision not in ("ALLOW", "BLOCK", "QUARANTINE"):
        raise ValueError("OPA response has an invalid decision.")
    return decision
