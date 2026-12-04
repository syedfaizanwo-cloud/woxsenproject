from typing import Any, Literal

from pydantic import BaseModel, Field


class GatewayRequest(BaseModel):
    request_id: str = Field(min_length=1, max_length=100)
    agent_id: str = Field(min_length=1, max_length=100)
    role: Literal["admin", "developer", "viewer"]

    tool_name: str = Field(min_length=1, max_length=100)
    arguments: dict[str, Any] = Field(default_factory=dict)


class GatewayResponse(BaseModel):
    request_id: str
    risk_score: float
    attack_vector: str
    decision: Literal["ALLOW", "BLOCK", "QUARANTINE"]
    reasoning: str