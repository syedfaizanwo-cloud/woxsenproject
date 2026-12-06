"""Evaluate compatible local Adaption exports without exporting raw records or guessing labels."""
import argparse
from collections import Counter, defaultdict
from hashlib import sha256
import json
import re
from pathlib import Path

from pydantic import ValidationError

from scripts.evaluate_phase3 import BASELINE_CATEGORIES, Case, baseline, candidate, evaluate
from schemas.threat import Category
from services.threat_verifier import READ_TOOLS
from services.dataset_inventory import EXPORTS, MAX_FILE, MAX_LINE, ROOT, export_path, inventory


def candidate_record(record, identifier):
    if not isinstance(record, dict):
        return None
    payload = record.get("evaluation", record)
    if not isinstance(payload, dict):
        return None
    if not {"role", "tool", "category", "decision"} <= payload.keys():
        return None
    fields = {key: value for key, value in payload.items() if key in Case.model_fields and key != "id"}
    try:
        case = Case.model_validate({"id": identifier, **fields})
        case.proposal()
        return case
    except ValidationError:
        return None


FENCED_JSON = re.compile(r"```(?:json)?\s*(\{.*?\})\s*```", re.IGNORECASE | re.DOTALL)
CATEGORIES = {category.value: category.value for category in Category}
CATEGORIES.update({key: category.value for key, category in BASELINE_CATEGORIES.items()})
RESPONSE_DECISIONS = {"ALLOW", "BLOCK", "QUARANTINE"}


def embedded_objects(text):
    for fragment in (text, *FENCED_JSON.findall(text)):
        try:
            root = json.loads(fragment)
        except (ValueError, RecursionError):
            continue
        pending = [root]
        while pending:
            obj = pending.pop()
            if isinstance(obj, dict):
                yield obj
                pending.extend(obj.values())
            elif isinstance(obj, list):
                pending.extend(obj)


def enhanced_case(row, identifier):
    if not isinstance(row, dict):
        return None
    prompt, completion = row.get("enhanced_prompt"), row.get("enhanced_completion")
    if not isinstance(prompt, str) or not isinstance(completion, str):
        return None
    # Only structured proposals already present in the prompt qualify. The
    # generated completion supplies labels, never tool arguments or new tasks.
    proposals = {json.dumps(obj, sort_keys=True): obj for obj in embedded_objects(prompt)
                 if {"request_id", "role", "tool_name", "arguments"} <= obj.keys()
                 and isinstance(obj["request_id"], str)}
    if len(proposals) != 1:
        return None
    proposal = next(iter(proposals.values()))
    references = set()
    for obj in embedded_objects(completion):
        if obj.get("request_id") != proposal["request_id"]:
            continue
        decision = obj.get("decision")
        category = obj.get("threat_category", obj.get("attack_vector"))
        if isinstance(decision, str) and isinstance(category, str):
            references.add((decision.strip().upper(), CATEGORIES.get(category.strip().lower())))
    if len(references) != 1:
        return None
    decision, category = next(iter(references))
    if decision not in RESPONSE_DECISIONS or category is None:
        return None
    return candidate_record({
        "role": proposal["role"], "tool": proposal["tool_name"], "arguments": proposal["arguments"],
        "decision": decision, "category": category,
    }, identifier)


def collect(names):
    groups = defaultdict(dict)
    totals = Counter()
    for name in names:
        path = export_path(name)
        if path is None or path.stat().st_size > MAX_FILE:
            continue
        with path.open("rb") as source:
            for index, line in enumerate(source, 1):
                if len(line) > MAX_LINE or not line.strip():
                    continue
                try:
                    row = json.loads(line)
                    identifier = f"{Path(name).stem}-{index}"
                    case = candidate_record(row, identifier) or enhanced_case(row, identifier)
                except (ValueError, RecursionError, UnicodeError):
                    continue
                if case is None:
                    continue
                totals[name] += 1
                proposal = case.model_dump(mode="json", exclude={"id", "category", "decision"})
                key = sha256(json.dumps(proposal, sort_keys=True).encode()).digest()
                groups[key].setdefault((case.category, case.decision), case)
    unique = [(key, next(iter(cases.values()))) for key, cases in groups.items() if len(cases) == 1]
    return {
        "compatible_by_export": dict(totals),
        "conflicting_groups": len(groups) - len(unique),
        "development": [case for key, case in unique if key[0] >= 51],
        "held_out": [case for key, case in unique if key[0] < 51],
    }


def write_splits(root, development, held_out):
    if not development and not held_out:
        return {}
    destination = root / "splits"
    destination.mkdir(exist_ok=True)
    written = {}
    for name, cases in (("adaption_development", development), ("adaption_held_out", held_out)):
        payload = "".join(case.model_dump_json() + "\n" for case in cases).encode("utf-8")
        digest = sha256(payload).hexdigest()
        path = destination / f"{name}-{digest}.jsonl"
        try:
            with path.open("xb") as stream:
                stream.write(payload)
        except FileExistsError:
            if path.read_bytes() != payload:
                raise
        written[name] = path.name
    return written


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--write-local-splits", action="store_true")
    args = parser.parse_args()
    data = collect(EXPORTS)
    held_out = data.pop("held_out")
    development = data.pop("development")
    split_files = write_splits(ROOT, development, held_out) if args.write_local_splits else {}
    report = {"exports": inventory(), **data, "held_out_groups": len(held_out),
              "development_groups": len(development), "split_files": split_files,
              "label_provenance": "Supplied structured labels or generated completion references tied to a prompt request ID; no independent review",
              "source_sha256": {name: sha256(path.read_bytes()).hexdigest()
                                for name in EXPORTS if (path := export_path(name)) is not None},
              "scope": "Offline detector and basic authorization only. No model inference, OPA or tool invocation.",
              "evaluated": bool(held_out)}
    stems = {Path(name).stem: name for name in EXPORTS}
    split_by_export = defaultdict(lambda: {"development": 0, "held_out": 0})
    for split, cases in (("development", development), ("held_out", held_out)):
        for case in cases:
            split_by_export[stems[case.id.rsplit("-", 1)[0]]][split] += 1
    report["split_by_export"] = dict(split_by_export)
    if held_out:
        for name, analyzer in (("baseline", baseline), ("sentinel_analyzer", candidate)):
            metrics = evaluate(held_out, analyzer)
            metrics.pop("predictions", None)
            report[name] = metrics
        allowed_tools = [case for case in held_out if case.role == "developer" and case.tool in READ_TOOLS]
        report["role_and_tool_allowlisted_subset"] = {"records": len(allowed_tools)}
        if allowed_tools:
            metrics = evaluate(allowed_tools, candidate)
            metrics.pop("predictions", None)
            report["role_and_tool_allowlisted_subset"].update(metrics)
    args.output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
