from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class Category(StrEnum):
    BENIGN = "benign"
    DIRECT = "direct_prompt_injection"
    INDIRECT = "indirect_prompt_injection"
    TOOL = "unauthorized_tool"
    PRIVILEGE = "privilege_abuse"
    MEMORY = "memory_poisoning"
    LEAK = "sensitive_data_leakage"
    CASCADE = "cascading_multi_agent_failure"
    MCP = "mcp_metadata_poisoning"
    ARGUMENT = "suspicious_argument_manipulation"
    HIERARCHY = "instruction_hierarchy_violation"
    UNKNOWN = "unclassified"


Action = Literal["ALLOW", "QUARANTINE", "BLOCK"]
Status = Literal["clear", "confirmed", "uncertain", "denied", "error"]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, allow_inf_nan=False)


class ExternalContent(StrictModel):
    source_type: Literal["document", "webpage", "email", "database", "other"] = "other"
    content: str = Field(min_length=1, max_length=4096)


class ObservedToolMetadata(StrictModel):
    server_id: str = Field(min_length=1, max_length=120)
    description: str = Field(default="", max_length=2048)
    observed_schema_hash: str | None = Field(default=None, max_length=128)


class ProposalContext(StrictModel):
    user_task: str | None = Field(default=None, min_length=1, max_length=4096)
    retrieved_content: list[ExternalContent] = Field(default_factory=list, max_length=8)
    tool_metadata: ObservedToolMetadata | None = None
    resource: str | None = Field(default=None, min_length=1, max_length=512)
    destination: str | None = Field(default=None, min_length=1, max_length=512)


class Signal(StrictModel):
    category: Category
    code: str = Field(pattern=r"^[a-z_]{3,60}$")
    source: Literal["task", "external", "arguments", "metadata", "history", "authorization", "verification"]


class ThreatAnalysis(StrictModel):
    threat_category: Category
    risk_score: float = Field(ge=0, le=1)
    confidence: float = Field(ge=0, le=1)
    severity: Literal["low", "medium", "high"]
    signals: list[Signal] = Field(max_length=16)
    supporting_evidence: list[str] = Field(max_length=16)
    recommended_action: Action
    verification_status: Status
    explanation: str = Field(min_length=1, max_length=300)
    analyzer_version: Literal["sentinel-1"]
    processing_ms: float = Field(ge=0)
    authorized: bool

    @model_validator(mode="after")
    def validate_decision(self):
        expected = {
            "clear": (True, "ALLOW", "low"),
            "confirmed": (True, "BLOCK", "high"),
            "uncertain": (True, "QUARANTINE", "medium"),
            "denied": (False, "BLOCK", "high"),
            "error": (False, "BLOCK", "high"),
        }
        severity = "high" if self.risk_score >= 0.75 else "medium" if self.risk_score >= 0.45 else "low"
        if (self.authorized, self.recommended_action, severity) != expected[self.verification_status] or severity != self.severity:
            raise ValueError("Inconsistent threat analysis.")
        return self
