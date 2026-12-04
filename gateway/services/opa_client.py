import os

import httpx
from dotenv import load_dotenv

load_dotenv()

OPA_URL = os.getenv("OPA_URL", "http://localhost:8181")


async def evaluate_policy(policy_input: dict) -> str:
    """
    Send a request to OPA and retrieve its security decision.
    """

    endpoint = f"{OPA_URL}/v1/data/agentlock/decision"

    async with httpx.AsyncClient(timeout=5.0) as client:
        response = await client.post(
            endpoint,
            json={"input": policy_input},
        )

        response.raise_for_status()

        result = response.json().get("result")

        if result not in ["ALLOW", "BLOCK", "QUARANTINE"]:
            return "BLOCK"

        return result