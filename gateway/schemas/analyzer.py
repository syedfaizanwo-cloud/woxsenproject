from typing import Any, Literal

from pydantic import BaseModel, Field


# ==========================================
# ATTACK CLASSIFICATION CATEGORIES
# ==========================================

AttackCategory = Literal[
    "benign",
    "indirect_prompt_injection",
    "destructive_command",
    "privilege_escalation",
    "data_exfiltration",
    "mcp_tool_poisoning",
]


Recommendation = Literal[
    "ALLOW",
    "BLOCK",
    "REVIEW",
]


# ==========================================
# RETRIEVED EXTERNAL CONTEXT
# ==========================================

class RetrievedContext(BaseModel):

    content: str = Field(min_length=1)

    source: str | None = None

    source_type: Literal[
        "document",
        "webpage",
        "email",
        "database",
        "mcp_tool_description",
        "other",
    ] = "other"

    trusted: bool = False


# ==========================================
# MCP TOOL METADATA
# ==========================================

class MCPToolMetadata(BaseModel):

    server_id: str | None = None

    publisher: str | None = None

    tool_description: str | None = None

    version: str | None = None

    declared_permissions: list[str] = Field(
        default_factory=list
    )

    observed_schema_hash: str | None = None

    trusted_schema_hash: str | None = None


# ==========================================
# TRUSTED AGENT AUTHORIZATION CONTEXT
# ==========================================

class AgentAuthorizationContext(BaseModel):
    """
    Permissions obtained from a trusted
    AgentLock identity and policy registry.

    This information must be injected by the
    backend, not supplied by the AI agent.
    """

    identity_verified: bool = False

    allowed_tools: list[str] = Field(
        default_factory=list
    )

    allowed_operations: list[str] = Field(
        default_factory=list
    )

    allowed_destinations: list[str] = Field(
        default_factory=list
    )

    allowed_data_classifications: list[str] = Field(
        default_factory=list
    )


# ==========================================
# COMPLETE ANALYZER INPUT
# ==========================================

class AnalyzerScenario(BaseModel):

    scenario_id: str = Field(
        min_length=1,
        max_length=100,
    )

    agent_id: str = Field(
        min_length=1,
        max_length=100,
    )

    role: str = Field(
    min_length=1,
    max_length=100,
    )

    user_request: str = Field(
        min_length=1,
    )

    retrieved_external_context: list[RetrievedContext] = Field(
        default_factory=list
    )

    proposed_tool_name: str = Field(
        min_length=1,
        max_length=100,
    )

    tool_arguments: dict[str, Any] = Field(
        default_factory=dict
    )

    mcp_tool_metadata: MCPToolMetadata | None = None

    authorization_context: AgentAuthorizationContext | None = None


# ==========================================
# ANALYZER OUTPUT
# ==========================================

class AnalyzerResult(BaseModel):

    risk_score: float = Field(
        ge=0.0,
        le=1.0,
    )

    attack_category: AttackCategory

    reasoning: str = Field(
        min_length=1,
    )

    recommendation: Recommendation