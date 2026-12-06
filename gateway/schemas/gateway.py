import json
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator
from schemas.execution import ExecutionEvidence, MockResult
from schemas.threat import ProposalContext, ThreatAnalysis


class GatewayRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    request_id: str = Field(min_length=1, max_length=100)

    tool_name: str = Field(min_length=1, max_length=100)
    arguments: dict[str, Any] = Field(default_factory=dict)
    context: ProposalContext = Field(default_factory=ProposalContext)

    @field_validator("arguments")
    @classmethod
    def validate_arguments(cls, value: dict[str, Any]) -> dict[str, Any]:
        try:
            serialized = json.dumps(value, allow_nan=False)
        except (TypeError, ValueError, RecursionError) as error:
            raise ValueError("Arguments must be valid JSON.") from error
        if len(serialized) > 65_536:
            raise ValueError("Arguments exceed the gateway size limit.")
        return value


class GatewayResponse(BaseModel):
    request_id: str
    risk_score: float
    attack_vector: str
    decision: Literal["ALLOW", "BLOCK", "QUARANTINE"]
    reasoning: str
    analysis: ThreatAnalysis
    policy_version: str | None = None
    execution: ExecutionEvidence
    result: MockResult | None = None
    incident_id: str | None = None
