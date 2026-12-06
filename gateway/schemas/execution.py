from enum import StrEnum
from typing import Literal

from pydantic import Field, model_validator

from schemas.threat import StrictModel


class ExecutionState(StrEnum):
    RECEIVED = "RECEIVED"
    ANALYZING = "ANALYZING"
    ALLOWED = "ALLOWED"
    BLOCKED = "BLOCKED"
    PENDING_REVIEW = "PENDING_REVIEW"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    EXECUTING = "EXECUTING"
    EXECUTED = "EXECUTED"
    FAILED = "FAILED"
    CANCELLED = "CANCELLED"


class MockPlan(StrictModel):
    tool: Literal["read_file", "list_files", "search"]
    resource: Literal["reports/quarterly.txt", "reports/inventory.txt", "reports"]
    query: Literal["quarterly", "inventory"] | None = None
    destination: Literal["local"] = "local"
    fingerprint: str = Field(pattern=r"^[a-f0-9]{64}$")


class MockResult(StrictModel):
    resource: str
    items: list[str] = Field(max_length=4)


class ExecutionEvidence(StrictModel):
    state: ExecutionState = ExecutionState.RECEIVED
    attempts: int = Field(default=0, ge=0, le=1)
    invocation: Literal["NOT_INVOKED", "UNKNOWN", "INVOKED"] = "NOT_INVOKED"
    started_at: str | None = None
    completed_at: str | None = None
    duration_ms: float | None = Field(default=None, ge=0)
    result_count: int | None = Field(default=None, ge=0, le=4)
    failure: Literal["agent_unavailable", "policy_changed", "tool_timeout", "tool_failure",
                     "registry_changed", "workflow_unverified"] | None = None

    @model_validator(mode="after")
    def validate_claim(self):
        claimed = {
            ExecutionState.EXECUTING: "UNKNOWN",
            ExecutionState.EXECUTED: "INVOKED",
            ExecutionState.FAILED: "INVOKED",
            ExecutionState.CANCELLED: "NOT_INVOKED",
        }
        expected = (1, claimed[self.state]) if self.state in claimed else (0, "NOT_INVOKED")
        if (self.attempts, self.invocation) != expected:
            raise ValueError("Invalid execution claim evidence.")
        return self
