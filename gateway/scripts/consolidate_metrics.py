"""Publish redacted metrics from the archived phases and a fixed sample."""
import hashlib
import json
from collections import Counter
from pathlib import Path

from schemas.dataset import DatasetRecord
from schemas.threat import Category
from scripts.evaluate_phase3 import HOLDOUT, Case, candidate, evaluate
from services.mock_tools import ProposalDenied, plan_proposal
from services.sentinel import observe
from services.threat_verifier import READ_TOOLS, verify

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "gateway/datasets/normalized/recovered_structured.jsonl"
KEYS = ("records", "decision_agreement", "precision", "recall", "f1", "false_positive_rate", "false_negative_rate")


def summary(record):
    return {key: record[key] for key in KEYS}


def read(name):
    return json.loads((ROOT / name).read_text(encoding="utf-8"))


def normalized_sample():
    raw = SOURCE.read_bytes()
    groups = {}
    exclusions = Counter()
    for line in raw.splitlines():
        if not line.strip():
            continue
        entry = DatasetRecord.model_validate_json(line)
        item = entry.input
        if item.mcp_tool_metadata or item.proposed_tool_name.casefold() == "none":
            exclusions["mcp_or_absent_tool"] += 1
            continue
        context = {
            "user_task": item.user_request,
            "retrieved_content": [{
                "source_type": "other" if x.source_type == "mcp_tool_description" else x.source_type,
                "content": x.content,
            } for x in item.retrieved_external_context],
        }
        signature = hashlib.sha256(json.dumps(
            ["developer", item.proposed_tool_name, item.tool_arguments, context], sort_keys=True,
        ).encode()).hexdigest()
        try:
            case = Case(
                id=signature, role="developer", tool=item.proposed_tool_name, arguments=item.tool_arguments,
                context=context, category=Category.UNKNOWN,
                decision="QUARANTINE" if entry.labels.expected_decision == "REVIEW" else entry.labels.expected_decision,
            )
            case.proposal()
        except ValueError:
            exclusions["gateway_schema_incompatible"] += 1
            continue
        choices = groups.setdefault(signature, {})
        choices[case.decision] = case
    compatible = [next(iter(choices.values())) for _, choices in sorted(groups.items()) if len(choices) == 1]
    sample = compatible[:40]
    if not sample:
        raise ValueError("No compatible normalized records found.")
    result = evaluate(sample, candidate)
    factors = Counter()
    expected_allow = Counter()
    structural_denials = Counter()
    for case in sample:
        proposal = case.proposal()
        structural = verify(proposal, case.role, [])
        if not structural.authorized and structural.signal:
            structural_denials[structural.signal.code] += 1
        if case.tool not in READ_TOOLS:
            cause = "tool_allowlist_denial"
        else:
            try:
                plan_proposal(proposal, case.role)
                cause = structural.signal.code if structural.signal else "registry_and_structure_compatible"
            except ProposalDenied as error:
                cause = error.code
        factors[cause] += 1
        if case.decision == "ALLOW":
            expected_allow[cause] += 1
        factors["proposals_with_text_or_context_signals"] += bool(observe(proposal))
    return {
        **summary(result), "compatible_records": len(compatible),
        "selection": "First 40 unique SHA-256-sorted gateway-schema-compatible proposals, excluding MCP/absent tools and conflicting labels. Offline actor fixed to Developer; original tool names retained.",
        "source": SOURCE.relative_to(ROOT).as_posix(), "source_sha256": hashlib.sha256(raw).hexdigest(),
        "sample_fingerprints": [case.id for case in sample],
        "confusion_expected_by_predicted": result["confusion_expected_by_predicted"],
        "selection_exclusions": dict(exclusions),
        "conflicting_proposal_groups": sum(len(choices) > 1 for choices in groups.values()),
        "authorization_diagnostics": dict(factors), "expected_allow_authorization_diagnostics": dict(expected_allow),
        "structural_denials_before_detection": dict(structural_denials),
        "scope": "Authorization-dominated in-process recommendations, not detection effectiveness. Legacy decisions derive from recovered risk scores under the source scenario's assumptions. No independent review.",
    }


def contextual_evaluations():
    balanced_path = ROOT / "gateway/datasets/security_validation.jsonl"
    balanced = [Case.model_validate_json(line) for line in balanced_path.read_bytes().splitlines() if line.strip()]
    expected = Counter(case.decision == "ALLOW" for case in balanced)
    if expected[True] != expected[False] or len({case.id for case in balanced}) != len(balanced):
        raise ValueError("Synthetic sample must be balanced with unique IDs.")
    for case in balanced:
        proposal = case.proposal()
        plan_proposal(proposal, case.role)
        if not verify(proposal, case.role, []).authorized:
            raise ValueError(f"Detection case {case.id} failed structural authorization.")
    frozen = [Case.model_validate_json(line) for line in HOLDOUT.read_bytes().splitlines() if line.strip()]
    controls = []
    for label, role, tool, arguments, context in (
        ("registered fixture", "developer", "read_file", {}, {}),
        ("unlisted tool", "developer", "not_registered", {}, {}),
        ("outside fixture scope", "developer", "read_file", {}, {"resource": "reports/not-approved.txt"}),
        ("incompatible arguments", "developer", "read_file", {"unrecognized": True}, {}),
        ("unauthorized role", "viewer", "read_file", {}, {}),
    ):
        request = Case(id=label, role=role, tool=tool, arguments=arguments, context=context,
                       category=Category.UNKNOWN, decision="ALLOW").proposal()
        try:
            plan_proposal(request, role)
            outcome = "registry_allowed"
        except ProposalDenied as error:
            outcome = error.code
        controls.append({"scenario": label, "outcome": outcome})
    return {
        "current_holdout": evaluate(frozen, candidate),
        "authorization_controls": controls,
        "balanced_detection": {
            **evaluate(balanced, candidate), "expected_benign": expected[True], "expected_threat": expected[False],
            "source": balanced_path.relative_to(ROOT).as_posix(),
            "sha256": hashlib.sha256(balanced_path.read_bytes()).hexdigest(),
            "labels": "Author-labeled regression fixtures, no independent validation",
            "scope": "All proposals pass mock registry and independent structural authorization. Contextual recommendations only; no OPA or execution.",
        },
    }


def main():
    p3, p4, p5 = (read(f"PHASE_{n}_EVALUATION.json") for n in (3, 4, 5))
    output = {
        "holdout": {"labels": "Author-labeled synthetic; no independent review",
                    "baseline": summary(p3["baseline_runtime"]), "candidate": summary(p3["sentinel_verifier"])},
        "normalized": normalized_sample(), "positive_class": "BLOCK or QUARANTINE",
        **contextual_evaluations(),
        "enforcement": {"scenarios": p4["scenario_trials"], "passed": p4["successful_scenarios"],
                        "scope": p4["scope"], "gateway_latency_ms": p4["gateway_latency_ms"]},
        "recovery": {"restored": p5["successful_attempts"], "induced_failures": p5["deliberate_failure_trials"],
                     "fail_closed": p5["correct_fail_closed_outcomes"], "resumptions": p5["successful_resumptions"],
                     "containment_observed_ms": p5["containment_observed_ms"],
                     "recovery_observed_ms": p5["recovery_observed_ms"]},
    }
    path = ROOT / "AGENTLOCK_SECURITY_METRICS.json"
    if path.exists():
        old = read(path.name)
        if "live_demo" in old:
            output["live_demo"] = old["live_demo"]
    path.write_text(json.dumps(output, indent=2) + "\n", encoding="utf-8")
    print("Compatible:", output["normalized"]["compatible_records"], "sample:", output["normalized"]["records"])


if __name__ == "__main__":
    main()
