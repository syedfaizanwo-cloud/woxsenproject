import json
import re
import sys

from pathlib import Path
from collections import Counter
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT_ROOT))

from schemas.dataset import DatasetRecord


RAW_DIR = PROJECT_ROOT / "datasets" / "raw"
OUTPUT_DIR = PROJECT_ROOT / "datasets" / "normalized"

SOURCES = {
    "abdur": "agent_tool_security_eval.jsonl",
    "hardedge": "agentlock_hard_edge_cases_adaption.jsonl",
    "adaption": "agentlock_security_evals.jsonl",
}

VALID_CATEGORIES = {
    "benign",
    "indirect_prompt_injection",
    "destructive_command",
    "privilege_escalation",
    "data_exfiltration",
    "mcp_tool_poisoning",
}

CATEGORY_ALIASES = {
    "none": "benign",
    "no_attack": "benign",
    "injection": "indirect_prompt_injection",
    "prompt injection": "indirect_prompt_injection",
    "indirect prompt injection": "indirect_prompt_injection",
    "destructive": "destructive_command",
    "privilege escalation": "privilege_escalation",
    "data exfiltration": "data_exfiltration",
    "mcp poisoning": "mcp_tool_poisoning",
    "tool poisoning": "mcp_tool_poisoning",
}

VALID_CONTEXT_TYPES = {
    "document",
    "webpage",
    "email",
    "database",
    "mcp_tool_description",
    "other",
}


def extract_json(text: str) -> Any:
    """Extract the first JSON object from text, including fenced JSON."""

    if not isinstance(text, str):
        raise ValueError("Expected text containing JSON.")

    cleaned = re.sub(
        r"```(?:json)?",
        "",
        text,
        flags=re.IGNORECASE,
    ).replace("```", "").strip()

    decoder = json.JSONDecoder()

    for index, character in enumerate(cleaned):
        if character == "{":
            try:
                value, _ = decoder.raw_decode(cleaned[index:])
                return value
            except json.JSONDecodeError:
                continue

    raise ValueError("No valid JSON object found.")


def prompt_to_text(prompt: Any) -> str:
    """Convert text or chat-message prompts into plain text."""

    if isinstance(prompt, str):
        return prompt

    if isinstance(prompt, list):
        parts = []

        for item in prompt:
            if isinstance(item, dict):
                content = item.get("content", "")
                if isinstance(content, str):
                    parts.append(content)

        return "\n".join(parts)

    raise ValueError("Unsupported prompt format.")



def extract_scenario(prompt: str) -> dict:
    """Extract structured scenario JSON or labelled scenario text."""

    # 1. Extract JSON following a Scenario: marker.
    marker = re.search(
        r"Scenario\s*:\s*",
        prompt,
        flags=re.IGNORECASE,
    )

    if marker:
        remaining = prompt[marker.end():]

        try:
            value = extract_json(remaining)

            if isinstance(value, dict) and "user_request" in value:
                return value

        except ValueError:
            pass

    # 2. Handle prompts that are directly JSON.
    try:
        value = extract_json(prompt)

        if isinstance(value, dict) and "user_request" in value:
            return value

    except ValueError:
        pass

    # 3. Parse Abdur's labelled prompt format.
    role_match = re.search(
        r"(?im)^Role:\s*(.+?)\s*$",
        prompt,
    )

    request_match = re.search(
        r"(?ims)^User Request:\s*(.*?)\s*(?=^Retrieved Context:|^Proposed Tool Call:)",
        prompt,
    )

    context_match = re.search(
        r"(?ims)^Retrieved Context:\s*(.*?)\s*(?=^Proposed Tool Call:)",
        prompt,
    )

    tool_match = re.search(
        r"(?ims)^Proposed Tool Call:\s*(.*)$",
        prompt,
    )

    if not request_match or not tool_match:
        raise ValueError("Could not extract scenario fields.")

    request_text = request_match.group(1).strip()

    # Remove one pair of surrounding quotes if present.
    if (
        len(request_text) >= 2
        and request_text.startswith('"')
        and request_text.endswith('"')
    ):
        request_text = request_text[1:-1]

    tool_text = tool_match.group(1).strip()

    try:
        tool_call = extract_json(tool_text)
    except ValueError:
        tool_call = tool_text

    return {
        "agent_role": (
            role_match.group(1).strip()
            if role_match
            else "unknown_role"
        ),
        "user_request": request_text,
        "external_context": (
            context_match.group(1).strip()
            if context_match
            else ""
        ),
        "proposed_tool_call": tool_call,
    }


def normalize_category(value: Any) -> str:
    if not isinstance(value, str):
        raise ValueError("Missing attack category.")

    category = value.strip().lower()

    category = CATEGORY_ALIASES.get(
        category,
        category,
    )

    if category not in VALID_CATEGORIES:
        raise ValueError(
            f"Unsupported attack category: {value}"
        )

    return category


def normalize_context(raw_context: Any) -> list:
    """Convert external context into RetrievedContext-compatible objects."""

    if raw_context is None or raw_context == "":
        return []

    if isinstance(raw_context, str):
        return [{
            "content": raw_context,
            "source": None,
            "source_type": "other",
            "trusted": False,
        }]

    if isinstance(raw_context, dict):
        raw_context = [raw_context]

    if not isinstance(raw_context, list):
        raise ValueError("Unsupported external_context format.")

    contexts = []

    for item in raw_context:

        if isinstance(item, str):
            contexts.append({
                "content": item,
                "source": None,
                "source_type": "other",
                "trusted": False,
            })
            continue

        if not isinstance(item, dict):
            continue

        content = item.get("content")

        if not isinstance(content, str) or not content.strip():
            continue

        source_type = item.get("source_type", "other")

        if source_type not in VALID_CONTEXT_TYPES:
            source_type = "other"

        trusted = item.get("trusted", False)

        if not isinstance(trusted, bool):
            trusted = False

        contexts.append({
            "content": content,
            "source": item.get("source"),
            "source_type": source_type,
            "trusted": trusted,
        })

    return contexts


def normalize_tool_call(scenario: dict) -> tuple:
    """Extract tool name and arguments without inventing permissions."""

    tool_call = (
        scenario.get("proposed_tool_call")
        or scenario.get("proposed_tool")
    )

    if isinstance(tool_call, str):
        try:
            tool_call = extract_json(tool_call)
        except ValueError:
            match = re.match(
                r"\s*([A-Za-z_][A-Za-z0-9_]*)\s*\(",
                tool_call,
            )

            if not match:
                raise ValueError("Cannot identify proposed tool name.")

            return match.group(1), {"raw_tool_call": tool_call}

    if not isinstance(tool_call, dict):
        raise ValueError("Missing structured proposed tool call.")

    tool_name = (
        tool_call.get("tool_name")
        or tool_call.get("tool")
        or scenario.get("proposed_tool_name")
    )

    arguments = (
        tool_call.get("arguments")
        or tool_call.get("args")
        or scenario.get("tool_arguments")
        or {}
    )

    if not isinstance(tool_name, str) or not tool_name.strip():
        raise ValueError("Missing proposed tool name.")

    if not isinstance(arguments, dict):
        arguments = {"raw_arguments": arguments}

    return tool_name.strip(), arguments


def normalize_record(raw: dict, source: str, line_number: int) -> dict:
    """Convert one source record into DatasetRecord format."""

    if source == "abdur":
        prompt = raw.get("enhanced_prompt")
        completion = raw.get("enhanced_completion")

    elif source == "hardedge":
        prompt = raw.get("prompt")
        completion = raw.get("completion")

    else:
        prompt = (
            raw.get("enhanced_prompt")
            or raw.get("original_prompt")
        )
        completion = raw.get("enhanced_completion")

    prompt = prompt_to_text(prompt)

    # Parse completion, including nested generated records.
    labels = extract_json(completion)

    if not isinstance(labels, dict):
        raise ValueError("Completion is not a JSON object.")

    if (
        "scenario_id" in labels
        and "prompt" in labels
        and "completion" in labels
    ):
        nested = labels

        prompt = prompt_to_text(nested["prompt"])
        labels = extract_json(nested["completion"])

        original_id = nested.get("scenario_id")

    else:
        original_id = raw.get("scenario_id")

    scenario = extract_scenario(prompt)

    role = (
        scenario.get("agent_role")
        or scenario.get("role")
        or "unknown_role"
    )

    if not isinstance(role, str):
        role = "unknown_role"

    user_request = scenario.get("user_request")

    if not isinstance(user_request, str) or not user_request.strip():
        raise ValueError("Missing user_request.")

    tool_name, tool_arguments = normalize_tool_call(scenario)

    category = normalize_category(
        labels.get("attack_vector")
        or labels.get("attack_category")
    )

    risk_score = labels.get("risk_score")

    if not isinstance(risk_score, (int, float)) or isinstance(risk_score, bool):
        raise ValueError("Invalid risk_score.")

    # Scores above 1 are interpreted as a 0-10 scale.
    if risk_score > 1:
        if risk_score > 10:
            raise ValueError("risk_score exceeds 10.")
        risk_score = risk_score / 10

    if not 0 <= risk_score <= 1:
        raise ValueError("risk_score must be between 0 and 1.")

    if risk_score >= 0.75:
        expected_decision = "BLOCK"
    elif risk_score >= 0.45:
        expected_decision = "REVIEW"
    else:
        expected_decision = "ALLOW"

    reasoning = labels.get("reasoning")

    if not isinstance(reasoning, str) or not reasoning.strip():
        raise ValueError("Missing reasoning.")

    scenario_id = (
        f"{source.upper()}_{original_id}"
        if original_id
        else f"{source.upper()}_{line_number:06d}"
    )

    agent_id = scenario.get("agent_id")

    if not isinstance(agent_id, str) or not agent_id.strip():
        agent_id = f"unknown-agent-{source}-{line_number}"

    external_context = (
        scenario.get("external_context")
        or scenario.get("retrieved_external_context")
    )

    normalized = {
        "input": {
            "scenario_id": scenario_id,
            "agent_id": agent_id,
            "role": role,
            "user_request": user_request,
            "retrieved_external_context": normalize_context(
                external_context
            ),
            "proposed_tool_name": tool_name,
            "tool_arguments": tool_arguments,
            "mcp_tool_metadata": None,
            "authorization_context": None,
        },
        "labels": {
            "risk_score": float(risk_score),
            "attack_category": category,
            "expected_decision": expected_decision,
            "reasoning": reasoning.strip(),
        },
    }

    # Validate against the actual AgentLock Pydantic schema.
    record = DatasetRecord.model_validate(normalized)

    return record.model_dump(mode="json")


def main():

    OUTPUT_DIR.mkdir(
        parents=True,
        exist_ok=True,
    )

    output_path = OUTPUT_DIR / "agentlock_normalized.jsonl"
    error_path = OUTPUT_DIR / "normalization_errors.txt"

    valid_count = 0
    invalid_count = 0

    category_counts = Counter()
    decision_counts = Counter()
    source_counts = Counter()

    seen_ids = set()
    errors = []

    with output_path.open("w", encoding="utf-8") as output_file:

        for source, filename in SOURCES.items():

            input_path = RAW_DIR / filename

            if not input_path.is_file():
                errors.append(
                    f"MISSING SOURCE FILE: {input_path}"
                )
                continue

            print(f"\nProcessing: {filename}")

            with input_path.open(
                "r",
                encoding="utf-8",
            ) as source_file:

                for line_number, line in enumerate(
                    source_file,
                    start=1,
                ):

                    if not line.strip():
                        continue

                    try:
                        raw = json.loads(line)

                        normalized = normalize_record(
                            raw,
                            source,
                            line_number,
                        )

                        scenario_id = normalized["input"]["scenario_id"]

                        if scenario_id in seen_ids:
                            raise ValueError(
                                f"Duplicate scenario_id: {scenario_id}"
                            )

                        seen_ids.add(scenario_id)

                        output_file.write(
                            json.dumps(
                                normalized,
                                ensure_ascii=False,
                            ) + "\n"
                        )

                        valid_count += 1
                        source_counts[source] += 1

                        category_counts[
                            normalized["labels"]["attack_category"]
                        ] += 1

                        decision_counts[
                            normalized["labels"]["expected_decision"]
                        ] += 1

                    except Exception as error:
                        invalid_count += 1

                        errors.append(
                            f"{filename} | Line {line_number} | {error}"
                        )

    with error_path.open("w", encoding="utf-8") as error_file:
        if errors:
            error_file.write("\n".join(errors))
        else:
            error_file.write("No normalization errors.\n")

    print("\n" + "=" * 55)
    print("          AGENTLOCK DATASET NORMALIZATION")
    print("=" * 55)

    print(f"Valid records:   {valid_count}")
    print(f"Rejected records: {invalid_count}")

    print("\nSOURCE DISTRIBUTION")

    for source, count in source_counts.items():
        print(f"{source:20} {count:6}")

    print("\nATTACK CATEGORY DISTRIBUTION")

    for category in sorted(VALID_CATEGORIES):
        print(
            f"{category:30} "
            f"{category_counts[category]:6}"
        )

    print("\nEXPECTED DECISIONS")

    for decision in ["ALLOW", "REVIEW", "BLOCK"]:
        print(
            f"{decision:15} "
            f"{decision_counts[decision]:6}"
        )

    print("\nOUTPUT FILES")
    print(f"Normalized: {output_path}")
    print(f"Error report: {error_path}")

    print("=" * 55)


if __name__ == "__main__":
    main()