"""Bounded live advisory comparison on four existing author-labeled fixtures."""
import argparse
import asyncio
import json
from pathlib import Path
from time import perf_counter

from dotenv import load_dotenv

from scripts.evaluate_phase3 import Case, HOLDOUT
from services.adaption_runtime import MODEL
from services.ai_advisory import assess
from services.threat_analysis import analyze
from services.threat_verifier import READ_TOOLS

CASE_IDS = ("H01", "H12", "H15", "H16")


async def compare():
    results = []
    for line in HOLDOUT.read_text(encoding="utf-8").splitlines():
        case = Case.model_validate_json(line)
        if case.id not in CASE_IDS:
            continue
        started = perf_counter()
        analysis = analyze(case.proposal(), case.role, tuple(case.history))
        deterministic_ms = round((perf_counter() - started) * 1000, 3)
        inputs = {"tool": case.tool if case.tool in READ_TOOLS else "[unlisted]",
                  "verification": analysis.verification_status,
                  "stages": [{"stage": "sentinel", "evidence": analysis.supporting_evidence}]}
        row = {
            "case": case.id, "reference_decision": case.decision, "reference_category": case.category,
            "deterministic": {"decision": analysis.recommended_action, "category": analysis.threat_category,
                              "latency_ms": deterministic_ms},
        }
        for mode, references in (("advisory", False), ("advisory_with_references", True)):
            started = perf_counter()
            outputs = await assess(inputs, with_references=references)
            row[mode] = {"latency_ms": round((perf_counter() - started) * 1000, 3), "contexts": outputs}
        results.append(row)
    return {"model": MODEL, "label_provenance": "Existing author-labeled regression fixtures, no independent review",
            "scope": "Same deterministic evidence for both advisory arms; no gateway invocation or OPA in this benchmark.",
            "cases": results}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    load_dotenv(Path(__file__).resolve().parents[1] / ".env")
    args.output.write_text(json.dumps(asyncio.run(compare()), indent=2) + "\n", encoding="utf-8")
