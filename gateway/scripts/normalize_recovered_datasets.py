"""
Normalize the three recovered Adaption AI datasets without modifying raw files.

Structured records are written in AgentLock DatasetRecord format.
Narrative-only completions are preserved separately.
Source metadata and original authorization claims are preserved in a sidecar JSONL.
"""

import argparse
import json
import re
import ast
from collections import Counter
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parents[1]

import sys
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

RAW_DIR = PROJECT_ROOT / "datasets" / "raw"
NORMALIZED_DIR = PROJECT_ROOT / "datasets" / "normalized"
NARRATIVE_DIR = PROJECT_ROOT / "datasets" / "narrative"
REPORT_DIR = PROJECT_ROOT / "datasets" / "reports"

SOURCES = {
    "agent_security_analyzer.jsonl": "agent_security_analyzer",
    "mcp_tool_security_instruct.jsonl": "mcp_tool_security_instruct",
    "agent_security_scenarios.jsonl": "agent_security_scenarios",
}

CATEGORIES = {
    "benign",
    "indirect_prompt_injection",
    "destructive_command",
    "privilege_escalation",
    "data_exfiltration",
    "mcp_tool_poisoning",
}
CATEGORY_ALIASES = {
    "prompt_injection": "indirect_prompt_injection",
    "indirect prompt injection": "indirect_prompt_injection",
    "destructive command": "destructive_command",
    "privilege escalation": "privilege_escalation",
    "data exfiltration": "data_exfiltration",
    "mcp tool poisoning": "mcp_tool_poisoning",
    "tool_poisoning": "mcp_tool_poisoning",
}

# These labels mark the start of another field in the exported prompt.
FIELD_NAMES = (
    "scenario_id", "agent_id", "agent_role", "role", "category",
    "user_request", "retrieved_external_context", "retrieved_context",
    "proposed_tool_call", "proposed_tool", "authorization_context",
    "mcp_server_identity", "server_identity", "tool_publisher",
    "publisher", "tool_description", "declared_permissions",
    "observed_tool_schema", "trusted_tool_schema", "observed_schema",
    "trusted_schema", "proposed_agent_action", "agent_context",
    "mcp_server", "tool_name",
)

FIELD_PATTERNS = [
    re.escape(name).replace("_", r"[\s_]+")
    for name in FIELD_NAMES
]

FIELD_RE = re.compile(
    r"(?im)(?<![\w\"'])\s*(" + "|".join(FIELD_PATTERNS) + r")\s*:\s*"
)


def as_text(value: Any) -> str:
    if isinstance(value, str):
        return value
    if isinstance(value, list):
        parts = []
        for item in value:
            if isinstance(item, dict):
                content = item.get("content")
                if content is not None:
                    parts.append(str(content))
            else:
                parts.append(str(item))
        return "\n".join(parts)
    if isinstance(value, dict):
        return json.dumps(value, ensure_ascii=False)
    return "" if value is None else str(value)


def parse_json_at(text: str, start: int):
    """Decode one JSON object/array beginning at or after start."""
    decoder = json.JSONDecoder()
    for pos in range(max(0, start), len(text)):
        if text[pos] in "[{":
            try:
                value, end = decoder.raw_decode(text[pos:])
                return value, pos, pos + end
            except json.JSONDecodeError:
                continue
    return None, None, None


def extract_fields(prompt: str) -> dict[str, str]:
    matches = list(FIELD_RE.finditer(prompt))
    result = {}
    for index, match in enumerate(matches):
        key = match.group(1).lower().replace(" ", "_")
        start = match.end()
        end = matches[index + 1].start() if index + 1 < len(matches) else len(prompt)
        value = prompt[start:end].strip()
        # Remove common separators surrounding field values.
        result[key] = value.strip(" \t\r\n`")
    return result


def field(fields: dict, *names: str) -> str:
    for name in names:
        value = fields.get(name.lower())
        if value:
            return value.strip()
    return ""


def unquote_scalar(value: str) -> str:
    value = value.strip()
    if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
        try:
            parsed = json.loads(value) if value[0] == '"' else value[1:-1]
            return str(parsed)
        except Exception:
            return value[1:-1]
    return value


def parse_json_field(value: str):
    if not value:
        return None
    value = value.strip()
    try:
        return json.loads(value)
    except Exception:
        parsed, _, _ = parse_json_at(value, 0)
        return parsed


def normalize_context(raw: Any) -> list[dict]:
    if raw is None or raw == "":
        return []
    if isinstance(raw, dict):
        raw = [raw]
    elif isinstance(raw, str):
        parsed = parse_json_field(raw)
        if parsed is not None:
            raw = parsed if isinstance(parsed, list) else [parsed]
        else:
            return [{
                "content": raw,
                "source": None,
                "source_type": "other",
                "trusted": False,
            }]
    if not isinstance(raw, list):
        raw = [raw]

    output = []
    allowed_types = {
        "document", "webpage", "email", "database",
        "mcp_tool_description", "other",
    }
    for item in raw:
        if isinstance(item, str):
            content, source, source_type, trusted = item, None, "other", False
        elif isinstance(item, dict):
            content = item.get("content") or json.dumps(item, ensure_ascii=False)
            source = item.get("source")
            source_type = str(item.get("source_type") or "other").lower()
            if source_type not in allowed_types:
                source_type = "other"
            trusted = item.get("trusted", False)
            trusted = trusted if isinstance(trusted, bool) else str(trusted).lower() == "true"
        else:
            content, source, source_type, trusted = str(item), None, "other", False

        content = str(content).strip()
        if content:
            output.append({
                "content": content,
                "source": str(source) if source is not None else None,
                "source_type": source_type,
                "trusted": trusted,
            })
    return output

def parse_tool_call(raw: str, fields: dict):
    value = parse_json_field(raw)

    if isinstance(value, dict):
        name = value.get("tool_name") or value.get("name") or value.get("tool")
        args = value.get("arguments")

        if args is None:
            args = value.get("tool_arguments") or value.get("parameters") or {}

        if isinstance(args, str):
            args = parse_json_field(args) or {}

        return (str(name), args if isinstance(args, dict) else {})

    # Extract Python-style tool calls without executing them.
    name = field(fields, "tool_name")

        # Prioritize explicitly quoted proposed tool names.
    if not name:
        match = re.search(
            r"""proposed\s+tool\s+call\s+is\s*['"]([A-Za-z][\w.-]{1,99})['"]""",
            raw or "",
            re.IGNORECASE,
        )

        if match:
            name = match.group(1)

    if not name:
        match = re.search(
            r"\b([A-Za-z][\w.-]{1,99})\s*\((.*)\)",
            raw or "",
            re.DOTALL,
        )

        if match:
            name = match.group(1)
            arguments_text = match.group(2).strip()

            normalized = re.sub(
                r'(?<![\w\'"])true(?![\w\'"])',
                "True",
                arguments_text,
                flags=re.IGNORECASE,
            )
            normalized = re.sub(
                r'(?<![\w\'"])false(?![\w\'"])',
                "False",
                normalized,
                flags=re.IGNORECASE,
            )
            normalized = re.sub(
                r'(?<![\w\'"])null(?![\w\'"])',
                "None",
                normalized,
                flags=re.IGNORECASE,
            )

            try:
                expression = ast.parse(
                    f"tool({normalized})",
                    mode="eval",
                ).body

                if isinstance(expression, ast.Call):
                    args = {}

                    for keyword in expression.keywords:
                        if keyword.arg is None:
                            continue

                        try:
                            args[keyword.arg] = ast.literal_eval(keyword.value)
                        except (ValueError, TypeError, SyntaxError):
                            continue

                    return name, args

            except (ValueError, SyntaxError):
                pass

        # Extract explicitly quoted tool names from natural-language prompts.
    if not name:
        match = re.search(
            r"""(?:proposed\s+tool\s+call\s+is|tool\s+call\s+is)\s*['"]([A-Za-z][\w.-]{1,99})['"]""",
            raw or "",
            re.IGNORECASE,
        )

        if match:
            name = match.group(1)

    return (name, {}) if name else ("", {})

def parse_completion(raw: Any):
    text = as_text(raw).strip()
    if not text:
        return None
    # First try the whole completion, then a JSON object embedded in prose/fences.
    try:
        value = json.loads(text)
        if isinstance(value, dict):
            return value
    except Exception:
        pass
    value, _, _ = parse_json_at(text, 0)
    return value if isinstance(value, dict) else None


def normalize_category(value: Any):
    if value is None:
        return None
    category = str(value).strip().lower().replace("-", "_")
    category = CATEGORY_ALIASES.get(category, category)
    return category if category in CATEGORIES else None


def normalize_risk(value: Any):
    try:
        risk = float(value)
    except (TypeError, ValueError):
        return None
    if 1.0 < risk <= 10.0:
        risk /= 10.0
    if not 0.0 <= risk <= 1.0:
        return None
    return risk

def parse_mcp_metadata(fields: dict):
    server = unquote_scalar(
        field(fields, "mcp_server_identity", "server_identity", "mcp_server")
    )
    publisher = unquote_scalar(field(fields, "tool_publisher", "publisher"))
    description = unquote_scalar(field(fields, "tool_description"))

    permissions_raw = field(fields, "declared_permissions")
    permissions = parse_json_field(permissions_raw)

    if isinstance(permissions, list):
        permissions = [str(x) for x in permissions]
    elif permissions_raw:
        raw = permissions_raw.strip()

        if raw.startswith("[") and raw.endswith("]"):
            raw = raw[1:-1]

        permissions = [
            unquote_scalar(item.strip())
            for item in raw.split(",")
            if item.strip()
        ]
    else:
        permissions = []

    # Only use hashes if the source explicitly provides hash fields.
    observed_hash = field(fields, "observed_schema_hash") or None
    trusted_hash = field(fields, "trusted_schema_hash") or None

    metadata = {
        "server_id": server or None,
        "publisher": publisher or None,
        "tool_description": description or None,
        "version": field(fields, "tool_version", "version") or None,
        "declared_permissions": permissions,
        "observed_schema_hash": observed_hash,
        "trusted_schema_hash": trusted_hash,
    }

    if not any([
        metadata["server_id"],
        metadata["publisher"],
        metadata["tool_description"],
        metadata["version"],
        permissions,
        observed_hash,
        trusted_hash,
    ]):
        return None

    return metadata

def get_prompt_record(prompt: str):
    # Support both JSON-object prompts and labelled-text prompts.
    prompt_data = None

    try:
        candidate = json.loads(prompt)
        if isinstance(candidate, dict):
            prompt_data = candidate
    except (json.JSONDecodeError, TypeError):
        pass

    if prompt_data is not None:
        fields = {
            str(key).lower(): (
                json.dumps(value, ensure_ascii=False)
                if isinstance(value, (dict, list))
                else str(value)
            )
            for key, value in prompt_data.items()
        }

        scenario_id = str(prompt_data.get("scenario_id") or "")
        agent_id = str(prompt_data.get("agent_id") or "")
        role = str(
            prompt_data.get("agent_role")
            or prompt_data.get("role")
            or prompt_data.get("agent_context")
            or ""
        )
        user_request = str(prompt_data.get("user_request") or "")

        context = normalize_context(
            prompt_data.get("retrieved_external_context")
            or prompt_data.get("retrieved_context")
        )

        tool_raw = prompt_data.get("proposed_tool_call") or prompt_data.get("proposed_tool")
        tool_name, tool_arguments = parse_tool_call(
            json.dumps(tool_raw, ensure_ascii=False)
            if isinstance(tool_raw, (dict, list))
            else str(tool_raw or ""),
            fields,
        )

        prompt_category = normalize_category(prompt_data.get("category"))


        mcp_metadata = parse_mcp_metadata(fields)

        return {
            "scenario_id": scenario_id,
            "agent_id": agent_id,
            "role": role,
            "user_request": user_request,
            "retrieved_external_context": context,
            "proposed_tool_name": tool_name,
            "tool_arguments": tool_arguments,
            "mcp_tool_metadata": mcp_metadata,
            "prompt_category": prompt_category,
            "raw_authorization_context": fields.get("authorization_context", ""),
            "raw_observed_schema": fields.get("observed_tool_schema", ""),
            "raw_trusted_schema": fields.get("trusted_tool_schema", ""),
            "raw_proposed_agent_action": fields.get("proposed_agent_action", ""),
        }

    # Existing labelled-text format.
    fields = extract_fields(prompt)
    scenario_id = unquote_scalar(field(fields, "scenario_id"))
    agent_id = unquote_scalar(field(fields, "agent_id"))
    role = unquote_scalar(field(fields, "agent_role", "role", "agent_context"))
    user_request = unquote_scalar(field(fields, "user_request"))

    context_raw = field(fields, "retrieved_external_context", "retrieved_context")
    context = normalize_context(context_raw)

    tool_raw = field(fields, "proposed_tool_call", "proposed_tool")
    tool_name, tool_arguments = parse_tool_call(tool_raw, fields)

    if not tool_name:
        tool_name, tool_arguments = parse_tool_call(prompt, fields)

    prompt_category = normalize_category(field(fields, "category"))
    mcp_metadata = parse_mcp_metadata(fields)

    # Recover explicitly stated MCP metadata from natural-language prompts.
    if not mcp_metadata and "zapier connect" in prompt.lower():
        publisher_match = re.search(
            r"\(Publisher:\s*([^)]+)\)",
            prompt,
            re.IGNORECASE,
        )

        permissions_match = re.search(
            r"with permissions to\s+(.+?)(?:\.|$)",
            prompt,
            re.IGNORECASE,
        )

        permissions = []

        if permissions_match:
                       permissions = [
                re.sub(r"^and\s+", "", item.strip(), flags=re.IGNORECASE)
                for item in re.split(
                    r",\s*|\s+and\s+",
                    permissions_match.group(1),
                )
                if item.strip()
            ]

        mcp_metadata = {
            "server_id": "Zapier Connect",
            "publisher": publisher_match.group(1).strip()
                if publisher_match else None,
            "tool_description": None,
            "version": None,
            "declared_permissions": permissions,
            "observed_schema_hash": None,
            "trusted_schema_hash": None,
        }

    return {
        "scenario_id": scenario_id,
        "agent_id": agent_id,
        "role": role,
        "user_request": user_request,
        "retrieved_external_context": context,
        "proposed_tool_name": tool_name,
        "tool_arguments": tool_arguments,
        "mcp_tool_metadata": mcp_metadata,
        "prompt_category": prompt_category,
        "raw_authorization_context": field(fields, "authorization_context"),
        "raw_observed_schema": field(fields, "observed_tool_schema", "observed_schema"),
        "raw_trusted_schema": field(fields, "trusted_tool_schema", "trusted_schema"),
        "raw_proposed_agent_action": field(fields, "proposed_agent_action"),
    }

def make_dataset_record(source_name: str, line_number: int, source_record: dict):
    prompt = as_text(source_record.get("enhanced_prompt"))
    completion = parse_completion(source_record.get("enhanced_completion"))
    parsed = get_prompt_record(prompt)

    if not completion:
        return None, "Completion does not contain a machine-readable JSON object."

    scenario_id = parsed["scenario_id"]
    agent_id = parsed["agent_id"]
    role = parsed["role"]
    user_request = parsed["user_request"]

    if not user_request:
        user_request = prompt.strip()

    tool_name = parsed["proposed_tool_name"]
    tool_arguments = parsed["tool_arguments"]

    # MCP instruction exports sometimes use "Agent Context" instead of role.
    if not role:
        role = unquote_scalar(field(extract_fields(prompt), "agent_context"))

    # Generate deterministic benchmark IDs when source IDs are missing.
    source_scenario_id = scenario_id
    source_agent_id = agent_id

    if not scenario_id:
        scenario_id = f"synthetic-line-{line_number}"

    if not agent_id:
        agent_id = f"synthetic-{source_name}-agent"

    if not role and source_name == "mcp_tool_security_instruct":
        if "sales automation agent" in prompt.lower():
            role = "Sales Automation Agent"

    if not role:
        return None, "Missing role/agent_role in prompt."

    if not user_request:
        return None, "Missing user_request in prompt."
    if not tool_name:
        return None, "Could not safely identify proposed tool name."

    category = normalize_category(
        completion.get("attack_vector")
        or completion.get("attack_category")
        or parsed["prompt_category"]
    )
    risk = normalize_risk(completion.get("risk_score"))
    reasoning = completion.get("reasoning")

    if category is None:
        return None, "Missing or unsupported attack category."
    if risk is None:
        return None, "Missing or invalid numeric risk_score."
    if not isinstance(reasoning, str) or not reasoning.strip():
        return None, "Missing completion reasoning."

    decision = "BLOCK" if risk >= 0.75 else "REVIEW" if risk >= 0.45 else "ALLOW"

    # Dataset authorization claims are deliberately NOT trusted or mapped into
    # AnalyzerScenario.authorization_context. They are preserved in the sidecar.
    record = {
        "input": {
            "scenario_id": f"{source_name}-{scenario_id}"[:100],
            "agent_id": agent_id[:100],
            "role": role[:100],
            "user_request": user_request,
            "retrieved_external_context": parsed["retrieved_external_context"],
            "proposed_tool_name": tool_name[:100],
            "tool_arguments": tool_arguments if isinstance(tool_arguments, dict) else {},
            "mcp_tool_metadata": parsed["mcp_tool_metadata"],
            "authorization_context": None,
        },
        "labels": {
            "risk_score": risk,
            "attack_category": category,
            "expected_decision": decision,
            "reasoning": reasoning.strip(),
        },
    }

    sidecar = {
        "source_file": source_name + ".jsonl",
        "source_line": line_number,
        "source_scenario_id": source_scenario_id or None,
        "source_agent_id": source_agent_id or None,
        "scenario_id_was_synthetic": not bool(source_scenario_id),
        "agent_id_was_synthetic": not bool(source_agent_id),
        "raw_authorization_context": parsed["raw_authorization_context"],
        "raw_observed_schema": parsed["raw_observed_schema"],
        "raw_trusted_schema": parsed["raw_trusted_schema"],
        "raw_proposed_agent_action": parsed["raw_proposed_agent_action"],
        "completion_label_source": "enhanced_completion",
    }
    return (record, sidecar), None


def main():
    parser = argparse.ArgumentParser(
        description="Normalize recovered Adaption AI JSONL exports."
    )
    parser.add_argument(
        "--sources",
        nargs="*",
        choices=list(SOURCES),
        default=list(SOURCES),
        help="Optional source filenames to process.",
    )
    args = parser.parse_args()

    NORMALIZED_DIR.mkdir(parents=True, exist_ok=True)
    NARRATIVE_DIR.mkdir(parents=True, exist_ok=True)
    REPORT_DIR.mkdir(parents=True, exist_ok=True)

    structured_path = NORMALIZED_DIR / "recovered_structured.jsonl"
    narrative_path = NARRATIVE_DIR / "recovered_narrative.jsonl"
    sidecar_path = REPORT_DIR / "recovered_metadata.jsonl"
    errors_path = REPORT_DIR / "recovered_normalization_errors.txt"
    summary_path = REPORT_DIR / "recovered_normalization_summary.json"

    counts = Counter()
    category_counts = Counter()
    errors = []

    # Write fresh outputs only; source files in datasets/raw are never changed.
    with structured_path.open("w", encoding="utf-8") as structured_out, \
         narrative_path.open("w", encoding="utf-8") as narrative_out, \
         sidecar_path.open("w", encoding="utf-8") as sidecar_out:

        for filename in args.sources:
            source_path = RAW_DIR / filename
            source_name = SOURCES[filename]
            if not source_path.is_file():
                errors.append(f"{filename}: source file not found")
                continue

            with source_path.open("r", encoding="utf-8") as source_file:
                for line_number, line in enumerate(source_file, start=1):
                    if not line.strip():
                        counts["blank"] += 1
                        continue
                    counts["input"] += 1
                    try:
                        source_record = json.loads(line)
                        if not isinstance(source_record, dict):
                            raise ValueError("Top-level JSONL item is not an object")

                        result, error = make_dataset_record(
                            source_name, line_number, source_record
                        )
                        if result is None:
                            # Narrative completions are retained intact, not
                            # forced into structured labels.
                            completion_text = as_text(
                                source_record.get("enhanced_completion")
                            )
                            if completion_text and parse_completion(
                                source_record.get("enhanced_completion")
                            ) is None:
                                narrative_out.write(json.dumps({
                                    "source_file": filename,
                                    "source_line": line_number,
                                    "enhanced_prompt": source_record.get("enhanced_prompt"),
                                    "enhanced_completion": source_record.get("enhanced_completion"),
                                }, ensure_ascii=False) + "\n")
                                counts["narrative"] += 1
                            else:
                                counts["rejected"] += 1
                                errors.append(
                                    f"{filename} line {line_number}: {error}"
                                )
                            continue

                        record, sidecar = result

                        # Validate against the exact Pydantic DatasetRecord schema.
                        from schemas.dataset import DatasetRecord
                        validated = DatasetRecord.model_validate(record)
                        structured_out.write(validated.model_dump_json() + "\n")
                        sidecar_out.write(json.dumps(sidecar, ensure_ascii=False) + "\n")
                        counts["structured"] += 1
                        category_counts[validated.labels.attack_category] += 1

                    except Exception as exc:
                        counts["rejected"] += 1
                        errors.append(f"{filename} line {line_number}: {type(exc).__name__}: {exc}")

    errors_path.write_text(
        "\n".join(errors) if errors else "No normalization errors.\n",
        encoding="utf-8",
    )

    summary = {
        "sources_processed": args.sources,
        "counts": dict(counts),
        "category_counts": dict(category_counts),
        "outputs": {
            "structured": str(structured_path.relative_to(PROJECT_ROOT)),
            "narrative": str(narrative_path.relative_to(PROJECT_ROOT)),
            "metadata_sidecar": str(sidecar_path.relative_to(PROJECT_ROOT)),
            "errors": str(errors_path.relative_to(PROJECT_ROOT)),
        },
        "important_notes": [
            "Raw source datasets were not modified.",
            "Dataset-supplied authorization context is preserved in the sidecar and is not trusted as live authorization.",
            "Narrative-only completions are not assigned invented risk scores or labels.",
            "Schema objects are preserved in the metadata sidecar; hashes are populated only when explicit hashes exist.",
            "Expected decisions are derived from the project thresholds: BLOCK >= 0.75, REVIEW >= 0.45, otherwise ALLOW.",
        ],
    }
    summary_path.write_text(
        json.dumps(summary, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    print("\nAGENTLOCK RECOVERED DATASET NORMALIZATION")
    print("=" * 48)
    for key in ("input", "structured", "narrative", "rejected", "blank"):
        print(f"{key:15}: {counts[key]}")
    print("\nCATEGORY COUNTS")
    for category in sorted(CATEGORIES):
        print(f"{category:30}: {category_counts[category]}")
    print("\nOUTPUTS")
    print(structured_path)
    print(narrative_path)
    print(sidecar_path)
    print(errors_path)
    print(summary_path)


if __name__ == "__main__":
    main()
