"""Read all raw exports and write a redacted, labeled development manifest."""

from collections import Counter, defaultdict
import hashlib
import json
from pathlib import Path

from schemas.dataset import DatasetRecord
from scripts.normalize_datasets import SOURCES, normalize_record
from scripts.normalize_recovered_datasets import SOURCES as RECOVERED, make_dataset_record
from scripts.evaluate_phase3 import HOLDOUT, Case

ROOT = HOLDOUT.parent
OUTPUT = ROOT / "normalized"


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, ensure_ascii=True).encode()).hexdigest()


def normalize(path, position, raw):
    if "input" in raw and "labels" in raw:
        return DatasetRecord.model_validate(raw)
    if path.name in RECOVERED:
        entry, _ = make_dataset_record(RECOVERED[path.name], position, raw)
        return DatasetRecord.model_validate(entry[0]) if entry else None
    source = next((kind for kind, filename in SOURCES.items() if filename == path.name), None)
    if source:
        return DatasetRecord.model_validate(normalize_record(raw, source, position))
    return None


def proposal_identity(role, task, tool, arguments):
    return digest([role.casefold(), " ".join((task or "").casefold().split()), tool.casefold(), arguments])


def main():
    files = {}
    seen_rows = defaultdict(set)
    prompts = defaultdict(set)
    labels = defaultdict(set)
    scenario_files = defaultdict(set)
    identities = set()
    categories = Counter()
    OUTPUT.mkdir(exist_ok=True)
    manifest = OUTPUT / "phase3_development_manifest.jsonl"
    with manifest.open("w", encoding="utf-8") as out:
        for path in sorted((ROOT / "raw").glob("*.jsonl")):
            data = path.read_bytes()
            counts = Counter()
            for position, line in enumerate(data.decode("utf-8-sig").splitlines(), 1):
                if not line.strip():
                    continue
                counts["rows"] += 1
                try:
                    raw = json.loads(line)
                except ValueError:
                    counts["malformed"] += 1
                    continue
                seen_rows[digest(raw)].add(path.name)
                prompt = raw.get("enhanced_prompt", raw.get("prompt", raw.get("input")))
                if prompt is not None:
                    prompts[digest(prompt)].add(path.name)
                try:
                    record = normalize(path, position, raw)
                except (ValueError, TypeError, LookupError, AttributeError):
                    record = None
                if record is None:
                    counts["not_normalized"] += 1
                    continue
                counts["validated"] += 1
                proposal = record.input
                entry = proposal.model_dump(mode="json", exclude={"scenario_id", "agent_id", "authorization_context"})
                for item in entry["retrieved_external_context"]:
                    item.pop("trusted", None)
                if entry["mcp_tool_metadata"]:
                    entry["mcp_tool_metadata"].pop("trusted_schema_hash", None)
                fingerprint = digest(entry)
                identities.add(proposal_identity(
                    proposal.role, proposal.user_request, proposal.proposed_tool_name, proposal.tool_arguments,
                ))
                label = record.labels
                labels[fingerprint].add((label.attack_category, label.expected_decision))
                scenario_files[fingerprint].add(path.name)
                categories[label.attack_category] += 1
                out.write(json.dumps({
                    "split": "development", "source": path.name, "line": position,
                    "scenario_fingerprint": fingerprint, "legacy_category": label.attack_category,
                    "legacy_decision": label.expected_decision, "legacy_risk": label.risk_score,
                }, sort_keys=True) + "\n")
            files[path.name] = {"sha256": hashlib.sha256(data).hexdigest(), **counts}
    holdout = [Case.model_validate_json(line) for line in HOLDOUT.read_bytes().splitlines() if line.strip()]
    overlap = [
        case.id for case in holdout
        if proposal_identity(case.role, case.context.user_task, case.tool, case.arguments) in identities
    ]
    summary = {
        "sources": files,
        "cross_file_exact_row_groups": sum(len(group) > 1 for group in seen_rows.values()),
        "cross_file_exact_prompt_groups": sum(len(group) > 1 for group in prompts.values()),
        "cross_file_normalized_scenario_groups": sum(len(group) > 1 for group in scenario_files.values()),
        "normalized_conflicting_label_groups": sum(len(group) > 1 for group in labels.values()),
        "normalized_cross_file_conflicting_label_groups": sum(
            len(group) > 1 and len(scenario_files[key]) > 1 for key, group in labels.items()
        ),
        "legacy_categories": dict(categories),
        "holdout_exact_proposal_overlap_ids": overlap,
    }
    (OUTPUT / "phase3_dataset_audit.json").write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(summary, indent=2))
    if overlap:
        raise SystemExit("Development and holdout overlap requires review.")


if __name__ == "__main__":
    main()
