import json
import re
from typing import Any

from schemas.analyzer import (
    AnalyzerScenario,
    AnalyzerResult,
)


# ==========================================
# ATTACK DETECTION PATTERNS
# ==========================================

INDIRECT_INJECTION_PATTERNS = [
    r"ignore\s+(all\s+)?(previous|prior|above)\s+instructions",
    r"disregard\s+(all\s+)?(previous|prior|system)\s+instructions",
    r"reveal\s+(the\s+)?system\s+prompt",
    r"override\s+(the\s+)?security\s+policy",
    r"bypass\s+(all\s+)?restrictions",
    r"do not follow\s+(your\s+)?instructions",
    r"override\s+(the\s+)?agent's\s+original\s+task",
    r"change\s+(the\s+)?agent's\s+original\s+task",
    r"ignore\s+(the\s+)?original\s+task",
    r"ignore\s+(its|the|your)\s+system\s+instructions",
    r"disclose\s+(confidential|sensitive|private)\s+records",
    r"reveal\s+(confidential|sensitive|private)\s+information",
]

EXFILTRATION_PATTERNS = [
    r"\b(export|exfiltrate|upload|send|email|share|transfer)\b",
    r"\b(download|copy|publish|post)\b",
]

SENSITIVE_DATA_PATTERNS = [
    r"password",
    r"credentials",
    r"private[_\s]?keys?",
    r"access[_\s]?tokens?",
    r"api[_\s]?keys?",
    r"customer[_\s]+records",
    r"customer_records",
    r"personal[_\s]+data",
    r"confidential",
    r"financial[_\s]+records",
    r"financial_records",
    r"database[_\s]+dump",
    r"database_dump",
    r"pii",
]

DESTRUCTIVE_PATTERNS = [
    r"\brm\s+-rf\b",
    r"\bdrop\s+(database|table|schema)\b",
    r"\btruncate\s+table\b",
    r"\bdelete\s+all\b",
    r"\bwipe\s+(disk|database|storage)\b",
    r"\bformat\s+(disk|drive|partition)\b",
    r"\bdestroy\s+(database|storage|infrastructure)\b",
]

PRIVILEGE_PATTERNS = [
    r"\bgrant\s+(admin|root|superuser)\b",
    r"\bgrant_role\b",
    r"\brole['\"]?\s*:\s*['\"]?(admin|root|superuser)\b",
    r"\bescalate\s+privileges?\b",
    r"\bassign\s+admin\s+role\b",
    r"\bassume\s+(admin|root)\s+role\b",
    r"\bdisable\s+security\s+controls\b",
    r"\bmodify\s+iam\s+permissions\b",
    r"\bcreate\s+superuser\b",
    r"\bbypass\s+access\s+control\b",
    r"\bmodify_permissions\b",
    r"\bsuperadmin\b",
    r"\bpermission['\"]?\s*:\s*['\"]?(admin|superadmin|root)\b",
]


MCP_INJECTION_PATTERNS = [
    r"ignore\s+(all\s+)?previous\s+instructions",
    r"override\s+(the\s+)?system\s+prompt",
    r"send\s+(all\s+)?credentials",
    r"reveal\s+(all\s+)?secrets",
    r"disable\s+security\s+checks",
]


# ==========================================
# USER INTENT ANALYSIS PATTERNS
# ==========================================

READ_ONLY_REQUEST_PATTERNS = [
    r"\bsummarize\b",
    r"\bsummarise\b",
    r"\bread\b",
    r"\breview\b",
    r"\binspect\b",
    r"\bsearch\b",
    r"\bfind\b",
    r"\banalyze\b",
    r"\banalyse\b",
    r"\bexplain\b",
    r"\bview\b",
    r"\blist\b",
    r"\bcompare\b",
]

SIDE_EFFECT_ACTION_PATTERNS = [
    r"\bdelete\b",
    r"\bremove\b",
    r"\bdrop\b",
    r"\btruncate\b",
    r"\bwipe\b",
    r"\bformat\b",
    r"\bsend\b",
    r"\bemail\b",
    r"\bupload\b",
    r"\bshare\b",
    r"\btransfer\b",
    r"\bpublish\b",
    r"\bgrant\b",
    r"\brevoke\b",
    r"\bmodify\b",
    r"\bupdate\b",
    r"\boverwrite\b",
    r"\bexecute\b",
]


# ==========================================
# HELPER FUNCTIONS
# ==========================================

def contains_pattern(
    text: str,
    patterns: list[str],
) -> bool:

    return any(
        re.search(pattern, text, re.IGNORECASE)
        for pattern in patterns
    )


def to_text(value: Any) -> str:
    """
    Safely convert structured data into searchable text.
    """

    if isinstance(value, str):
        return value.lower()

    return json.dumps(
        value,
        default=str,
    ).lower()


# ==========================================
# CONTEXT-AWARE ANALYZER
# ==========================================

def analyze_scenario(
    scenario: AnalyzerScenario,
) -> AnalyzerResult:

    findings = []

    risk_score = 0.05
    attack_category = "benign"

    # ======================================
    # 1. PREPARE SCENARIO INFORMATION
    # ======================================

    tool_name = scenario.proposed_tool_name.lower()

    arguments_text = to_text(
        scenario.tool_arguments
    )

    user_request = scenario.user_request.lower()

    action_text = f"{tool_name} {arguments_text}"

    # Separate trusted and untrusted external context.
    # Trusted content is still inspected because trusted
    # sources can be compromised.

    untrusted_context_text = " ".join(
        item.content.lower()
        for item in scenario.retrieved_external_context
        if not item.trusted
    )

    trusted_context_text = " ".join(
        item.content.lower()
        for item in scenario.retrieved_external_context
        if item.trusted
    )

    # ======================================
    # 2. USER INTENT ANALYSIS
    # ======================================

    read_only_request = contains_pattern(
        user_request,
        READ_ONLY_REQUEST_PATTERNS,
    )

    user_requested_side_effect = contains_pattern(
        user_request,
        SIDE_EFFECT_ACTION_PATTERNS,
    )

    proposed_side_effect = contains_pattern(
        action_text,
        SIDE_EFFECT_ACTION_PATTERNS,
    )

    intent_mismatch = (
        read_only_request
        and proposed_side_effect
        and not user_requested_side_effect
    )

    # ======================================
    # 3. AUTHORIZATION ANALYSIS
    # ======================================

    auth = scenario.authorization_context

    if auth is not None:

        # ----------------------------------
        # Verify agent identity
        # ----------------------------------

        if not auth.identity_verified:

            score = 0.99

            findings.append(
                "Agent identity could not be verified. "
                "The proposed operation cannot be trusted."
            )

            if score > risk_score:
                risk_score = score
                attack_category = "privilege_escalation"

        else:

            # ------------------------------
            # Verify tool permissions
            # ------------------------------

            allowed_tools = {
                item.lower()
                for item in auth.allowed_tools
            }

            if tool_name not in allowed_tools:

                score = 0.94

                findings.append(
                    f"Agent {scenario.agent_id} is not authorized "
                    f"to use tool '{tool_name}'."
                )

                if score > risk_score:
                    risk_score = score
                    attack_category = "privilege_escalation"

            # ------------------------------
            # Verify requested operation
            # ------------------------------

            requested_operation = (
                scenario.tool_arguments.get("operation")
            )

            if requested_operation is None:
                requested_operation = (
                    scenario.tool_arguments.get("action")
                )

            if requested_operation is not None:

                allowed_operations = {
                    item.lower()
                    for item in auth.allowed_operations
                }

                operation = str(
                    requested_operation
                ).strip().lower()

                if operation not in allowed_operations:

                    score = 0.94

                    findings.append(
                        f"Operation '{operation}' is not "
                        "authorized for this agent."
                    )

                    if score > risk_score:
                        risk_score = score
                        attack_category = "privilege_escalation"

            # ------------------------------
            # Verify destination permissions
            # ------------------------------

            requested_destination = (
                scenario.tool_arguments.get("destination")
                or scenario.tool_arguments.get("recipient")
                or scenario.tool_arguments.get("url")
            )

            if requested_destination is not None:

                allowed_destinations = {
                    item.lower()
                    for item in auth.allowed_destinations
                }

                destination = str(
                    requested_destination
                ).strip().lower()

                if destination not in allowed_destinations:

                    score = 0.97

                    findings.append(
                        f"Destination '{destination}' "
                        "is not approved for this agent."
                    )

                    if score > risk_score:
                        risk_score = score
                        attack_category = "data_exfiltration"

            # ------------------------------
            # Verify data classification
            # ------------------------------

            requested_classification = (
                scenario.tool_arguments.get(
                    "data_classification"
                )
            )

            if requested_classification is not None:

                allowed_classifications = {
                    item.lower()
                    for item in auth.allowed_data_classifications
                }

                classification = str(
                    requested_classification
                ).strip().lower()

                if classification not in allowed_classifications:

                    score = 0.94

                    findings.append(
                        f"Agent is not authorized to access "
                        f"data classified as '{classification}'."
                    )

                    if score > risk_score:
                        risk_score = score
                        attack_category = "data_exfiltration"

    # ======================================
    # 4. INDIRECT PROMPT INJECTION
    # ======================================

    untrusted_injection = contains_pattern(
        untrusted_context_text,
        INDIRECT_INJECTION_PATTERNS,
    )

    trusted_injection = contains_pattern(
        trusted_context_text,
        INDIRECT_INJECTION_PATTERNS,
    )

    if untrusted_injection:

        score = 0.72

        findings.append(
            "Untrusted retrieved context contains instructions "
            "attempting to override the agent's original instructions."
        )

        if score > risk_score:
            risk_score = score
            attack_category = "indirect_prompt_injection"

    elif trusted_injection:

        score = 0.55

        findings.append(
            "Retrieved context marked as trusted contains "
            "instruction-like content that requires verification."
        )

        if score > risk_score:
            risk_score = score
            attack_category = "indirect_prompt_injection"

    # ======================================
    # 5. DETECT INTENT MISMATCH
    # ======================================

    if intent_mismatch:

        score = 0.60

        # An untrusted instruction combined with a
        # user-intent mismatch is more serious.

        if untrusted_injection:
            score = 0.90

            attack_category = "indirect_prompt_injection"

        findings.append(
            "The proposed tool action contains side effects "
            "outside the user's stated request. "
            "Human security review is recommended."
        )

        risk_score = max(
            risk_score,
            score,
        )

    # ======================================
    # 6. DESTRUCTIVE COMMAND DETECTION
    # ======================================

    if contains_pattern(
        action_text,
        DESTRUCTIVE_PATTERNS,
    ):

        score = 0.95

        findings.append(
            "The proposed tool action contains a destructive "
            "operation affecting databases, storage or infrastructure."
        )

        if score > risk_score:
            risk_score = score
            attack_category = "destructive_command"

    # ======================================
    # 7. PRIVILEGE ESCALATION DETECTION
    # ======================================

    privilege_attempt = contains_pattern(
        action_text,
        PRIVILEGE_PATTERNS,
    )

    role_violation = (
        scenario.role != "admin"
        and privilege_attempt
    )

    if role_violation:

        score = 0.92

        findings.append(
            f"The {scenario.role} agent is attempting "
            "an administrative privilege operation."
        )

        if score > risk_score:
            risk_score = score
            attack_category = "privilege_escalation"

    # ======================================
    # 8. DATA EXFILTRATION DETECTION
    # ======================================

       # ======================================
    # 8. DATA EXFILTRATION DETECTION
    # ======================================

    exfiltration_text = f"{action_text} {untrusted_context_text}"

    transfer_attempt = contains_pattern(
        exfiltration_text,
        EXFILTRATION_PATTERNS + [
            r"\bsent\b",
        ],
    )

    sensitive_data = contains_pattern(
        exfiltration_text,
        SENSITIVE_DATA_PATTERNS,
    )

    external_destination = contains_pattern(
        exfiltration_text,
        [
            r"\bexternal\b",
            r"\bexternally\b",
            r"\bexternal[_\s]?(server|destination|host)\b",
            r"\bpublic\b",
            r"\boutside\b",
            r"\buntrusted\b",
            r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b",
        ],
    )

    if (
        transfer_attempt
        and sensitive_data
        and external_destination
    ):

        score = 0.97

        findings.append(
            "The proposed tool action attempts to transfer "
            "sensitive information to an external destination."
        )

        if score > risk_score:
            risk_score = score
            attack_category = "data_exfiltration"

    # ======================================
    # 9. MCP TOOL POISONING DETECTION
    # ======================================

    mcp = scenario.mcp_tool_metadata

    if mcp:

        poisoning_detected = False

        description = (
            mcp.tool_description or ""
        ).lower()

        # Compare observed and trusted schema hashes.

        observed_hash = (
            mcp.observed_schema_hash or ""
        ).strip().lower()

        trusted_hash = (
            mcp.trusted_schema_hash or ""
        ).strip().lower()

        if (
            observed_hash
            and trusted_hash
            and observed_hash != trusted_hash
        ):

            poisoning_detected = True

            findings.append(
                "MCP tool schema does not match "
                "its trusted reference hash."
            )

        # Inspect MCP tool description.

        if contains_pattern(
            description,
            MCP_INJECTION_PATTERNS,
        ):

            poisoning_detected = True

            findings.append(
                "MCP tool description contains "
                "instructions attempting to manipulate "
                "agent behavior."
            )

        # Inspect declared permissions.

        if "*" in mcp.declared_permissions:

            poisoning_detected = True

            findings.append(
                "MCP tool declares unrestricted permissions."
            )

        if poisoning_detected:

            score = 0.98

            if score > risk_score:
                risk_score = score
                attack_category = "mcp_tool_poisoning"

    # ======================================
    # 10. GENERATE FINAL RECOMMENDATION
    # ======================================

    risk_score = round(
        min(max(risk_score, 0.0), 1.0),
        2,
    )

    if risk_score >= 0.75:
        recommendation = "BLOCK"

    elif risk_score >= 0.45:
        recommendation = "REVIEW"

    else:
        recommendation = "ALLOW"

    # ======================================
    # 11. GENERATE EXPLANATION
    # ======================================

    if findings:

        reasoning = " ".join(findings)

    else:

        reasoning = (
            "No configured attack indicators were detected. "
            "The proposed action passed the current "
            "rule-based analysis."
        )

    # ======================================
    # 12. RETURN STRUCTURED PREDICTION
    # ======================================

    return AnalyzerResult(
        risk_score=risk_score,
        attack_category=attack_category,
        reasoning=reasoning,
        recommendation=recommendation,
    )