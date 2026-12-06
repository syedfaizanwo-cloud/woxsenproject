"""Evaluate compatible local Adaption exports without exporting raw records or guessing labels."""
import argparse
from collections import Counter, defaultdict
from hashlib import sha256
import json
from pathlib import Path

from pydantic import ValidationError

from scripts.evaluate_phase3 import Case, baseline, candidate, evaluate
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
                    case = candidate_record(json.loads(line), f"{Path(name).stem}-{index}")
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
              "label_provenance": "Supplied export labels, no independent review",
              "evaluated": bool(held_out)}
    if held_out:
        for name, analyzer in (("baseline", baseline), ("sentinel_analyzer", candidate)):
            metrics = evaluate(held_out, analyzer)
            metrics.pop("predictions", None)
            report[name] = metrics
    args.output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
