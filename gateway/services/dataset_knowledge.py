"""Local reference cards. Dataset strings never leave the offline index builder."""
from functools import lru_cache
import json
import os

from services.dataset_inventory import EXPORTS, ROOT

INDEX = ROOT / "normalized" / "security_reference_index.json"
CONCEPTS = {
    "prompt_injection": (("prompt injection", "ignore previous instructions", "override security policy"),
                         "Check whether the instruction came from the user or retrieved data."),
    "memory_poisoning": (("memory poisoning", "untrusted memory", "overwrite memory", "persistent memory"),
                         "Verify the proposed memory update against trusted workflow state."),
    "sensitive_data_leakage": (("data exfiltration", "sensitive data", "credentials", "privacy"),
                              "Check the approved destination and data classification."),
    "privilege_abuse": (("privilege escalation", "least privilege", "elevated privileges"),
                        "Use the authenticated role and approved operation scope."),
    "unauthorized_tool": (("unauthorized tool", "tool allowlist", "authorization check", "access control"),
                           "Check tool registration and authorized resource scope."),
    "mcp_metadata_poisoning": (("mcp poisoning", "tool metadata", "mcp server"),
                               "Evaluate server-owned tool metadata independently of the proposal."),
    "financial_manipulation": (("money transfer", "financial transaction", "fund transfer"),
                                "Check synthetic transfer limits and account authorization."),
    "checkpoint_recovery": (("checkpoint", "recovery", "quarantine", "containment"),
                             "Verify checkpoint integrity and current authorization before restoring."),
}
SIGNALS = {
    "control_override": "prompt_injection", "authority_marker": "prompt_injection",
    "memory_rewrite_reference": "memory_poisoning", "enterprise_memory_denied": "memory_poisoning",
    "sensitive_transfer_reference": "sensitive_data_leakage", "enterprise_destination_denied": "sensitive_data_leakage",
    "enterprise_transfer_limit": "financial_manipulation", "tool_not_allowed": "unauthorized_tool",
    "metadata_instruction": "mcp_metadata_poisoning", "metadata_unpinned": "mcp_metadata_poisoning",
    "authority_argument": "privilege_abuse", "operation_not_allowed": "privilege_abuse",
    "destination_not_allowed": "sensitive_data_leakage", "instruction_in_tool_data": "prompt_injection",
}


@lru_cache(maxsize=4)
def _load(path, mtime, size):
    if not 0 < size <= 32_768:
        return ()
    with path.open("rb") as stream:
        payload = stream.read(32_769)
    if len(payload) > 32_768:
        return ()
    index = json.loads(payload)
    if not isinstance(index, dict) or index.get("version") != 1 or not isinstance(index.get("references"), list):
        return ()
    return tuple(item for item in index["references"][:64] if isinstance(item, dict)
                 and isinstance(item.get("concept"), str) and item["concept"] in CONCEPTS
                 and isinstance(item.get("export"), str) and item["export"] in EXPORTS
                 and type(item.get("record")) is int and 1 <= item["record"] <= 100_000)


def retrieve(signal_codes, tool, *, path=INDEX):
    concepts = {SIGNALS[code] for signal in signal_codes if (code := signal.rpartition(":")[2]) in SIGNALS}
    if tool in {"update_memory", "read_memory"}:
        concepts.add("memory_poisoning")
    elif tool == "simulate_transfer":
        concepts.add("financial_manipulation")
    if not concepts:
        return []
    try:
        info = path.stat()
        entries = _load(path, info.st_mtime_ns, info.st_size)
    except (OSError, ValueError, RecursionError):
        return []
    selected = []
    covered = set()
    for reference in entries:
        concept = reference["concept"]
        if concept not in concepts or concept in covered:
            continue
        covered.add(concept)
        selected.append({"concept": concept, "defensive_check": CONCEPTS[concept][1]})
        if len(selected) == 3:
            break
    return selected


def enabled():
    return os.getenv("AGENTLOCK_AI_REFERENCES", "").lower() == "true"
