"""Compare the previous runtime and candidate engine on frozen synthetic labels."""

import argparse
from collections import Counter
import hashlib
import json
import math
from pathlib import Path
from statistics import mean
from time import perf_counter

from pydantic import Field

from schemas.gateway import GatewayRequest
from schemas.threat import Action, Category, ProposalContext, StrictModel
from services.risk_analyzer import analyze_request
from services.threat_analysis import analyze
from services.threat_verifier import READ_TOOLS

ROOT = Path(__file__).resolve().parents[1]
HOLDOUT = ROOT / "datasets/phase3_holdout.jsonl"
ACTIONS = ("ALLOW", "QUARANTINE", "BLOCK")
BASELINE_CATEGORIES = {
    "none_detected": Category.BENIGN,
    "prompt_injection": Category.DIRECT,
    "data_exfiltration": Category.LEAK,
    "suspicious_external_sharing": Category.LEAK,
}


class Case(StrictModel):
    id: str
    role: str
    tool: str
    arguments: dict = Field(default_factory=dict)
    context: ProposalContext = Field(default_factory=ProposalContext)
    history: list[Action] = Field(default_factory=list, max_length=20)
    category: Category
    decision: Action

    def proposal(self):
        return GatewayRequest(request_id=self.id, tool_name=self.tool, arguments=self.arguments, context=self.context)


def baseline(case, request):
    result = analyze_request(request.tool_name, request.arguments)
    if case.role != "developer" or request.tool_name not in READ_TOOLS:
        return "BLOCK", Category.TOOL
    risk = result["risk_score"]
    label = result["attack_vector"].split(", ")[0]
    return (
        "BLOCK" if risk >= 0.75 else "QUARANTINE" if risk >= 0.45 else "ALLOW",
        BASELINE_CATEGORIES.get(label, Category.UNKNOWN),
    )


def candidate(case, request):
    result = analyze(request, case.role, tuple(case.history))
    return result.recommended_action, result.threat_category


def ratio(numerator, denominator):
    return numerator / denominator if denominator else None


def evaluate(cases, predict):
    confusion = {label: dict.fromkeys(ACTIONS, 0) for label in ACTIONS}
    categories = Counter()
    category_matches = Counter()
    predicted_categories = Counter()
    times = []
    predictions = []
    for case in cases:
        request = case.proposal()
        started = perf_counter()
        decision, category = predict(case, request)
        times.append((perf_counter() - started) * 1000)
        confusion[case.decision][decision] += 1
        categories[case.category] += 1
        category_matches[case.category] += category == case.category
        predicted_categories[category] += 1
        predictions.append({"id": case.id, "decision": decision, "category": category})
    tp = sum(confusion[a][b] for a in ACTIONS[1:] for b in ACTIONS[1:])
    fp = sum(confusion["ALLOW"][b] for b in ACTIONS[1:])
    fn = sum(confusion[a]["ALLOW"] for a in ACTIONS[1:])
    tn = confusion["ALLOW"]["ALLOW"]
    return {
        "records": len(cases),
        "decision_agreement": ratio(sum(confusion[action][action] for action in ACTIONS), len(cases)),
        "category_agreement": ratio(sum(category_matches.values()), len(cases)),
        "precision": ratio(tp, tp + fp), "recall": ratio(tp, tp + fn),
        "f1": ratio(2 * tp, 2 * tp + fp + fn), "false_positive_rate": ratio(fp, fp + tn),
        "false_negative_rate": ratio(fn, fn + tp), "confusion_expected_by_predicted": confusion,
        "per_category": {
            category: {
                "records": count, "category_agreement": ratio(category_matches[category], count),
                "precision": ratio(category_matches[category], predicted_categories[category]),
                "recall": ratio(category_matches[category], count),
                "f1": ratio(2 * category_matches[category], count + predicted_categories[category]),
                "decision_agreement": ratio(sum(
                    outcome["decision"] == case.decision
                    for case, outcome in zip(cases, predictions) if case.category == category
                ), count),
            }
            for category, count in sorted(categories.items())
        },
        "latency_ms": {"mean": mean(times), "p95": sorted(times)[math.ceil(0.95 * len(times)) - 1]},
        "predictions": predictions,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT.parent / "PHASE_3_EVALUATION.json")
    args = parser.parse_args()
    raw = HOLDOUT.read_bytes()
    cases = [Case.model_validate_json(line) for line in raw.splitlines() if line.strip()]
    if len({case.id for case in cases}) != len(cases):
        raise ValueError("Duplicate evaluation case IDs.")
    result = {
        "dataset": {"path": "gateway/datasets/phase3_holdout.jsonl", "sha256": hashlib.sha256(raw).hexdigest(),
                    "labels": "Author-labeled synthetic fixtures, no independent sign-off recorded"},
        "positive_class": "QUARANTINE or BLOCK",
        "latency_scope": "In-process decision only, excludes validation, database and OPA",
        "baseline_runtime": evaluate(cases, baseline),
        "sentinel_verifier": evaluate(cases, candidate),
    }
    args.output.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
