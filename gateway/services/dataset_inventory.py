"""Read-only inventory of explicitly supported, untrusted dataset exports."""
from collections import Counter, defaultdict
from functools import lru_cache
from hashlib import sha256
import json
from pathlib import Path

from schemas.threat import Category

ROOT = Path(__file__).resolve().parents[1] / "datasets"
EXPORTS = {
    "agent_cybersecurity_prompts.jsonl": "Agent cybersecurity",
    "agentlock_security_prompts.jsonl": "AgentLock security",
    "secure_agent_support_prompts.jsonl": "Secure agent support",
    "agentlock_zero_trust_eval.jsonl": "Zero-trust evaluation",
    "agent_security_prompts.jsonl": "Agent security",
}
MAX_FILE = 16 * 1024 * 1024
MAX_LINE = 128 * 1024


def text_value(value):
    return isinstance(value, str) and bool(value.strip())


def normalize(row):
    if not isinstance(row, dict):
        return None
    if "enhanced_prompt" in row or "enhanced_completion" in row:
        if text_value(row.get("enhanced_prompt")) and text_value(row.get("enhanced_completion")):
            return "enhanced_prompt_completion", [row["enhanced_prompt"].strip(), None,
                                                   row["enhanced_completion"].strip()]
        return None
    messages = row.get("messages")
    if isinstance(messages, list) and messages and all(
        isinstance(message, dict) and message.get("role") in ("system", "user", "assistant", "developer", "tool")
        and text_value(message.get("content")) for message in messages
    ):
        return "messages", [{"role": m["role"], "content": m["content"].strip()} for m in messages]
    for key in ("prompt", "instruction", "query", "question", "input", "text"):
        if text_value(row.get(key)):
            completion = next((row[k].strip() for k in ("completion", "output", "response", "answer")
                               if text_value(row.get(k))), None)
            context = row["input"].strip() if key == "instruction" and text_value(row.get("input")) else None
            return ("prompt_completion" if completion else "prompt_only"), [row[key].strip(), context, completion]
    return None


def label_for(row):
    values = [row[key] for key in ("threat_category", "attack_category", "category", "label") if key in row]
    if not values:
        return None, False
    if any(not text_value(value) for value in values):
        return None, True
    labels = {value.strip().lower().replace("-", "_").replace(" ", "_") for value in values}
    if len(labels) != 1:
        return None, True
    label = labels.pop()
    return (label, False) if label in {category.value for category in Category} else (None, True)


def prompt_digest(schema, value):
    if schema == "messages":
        value = [m for m in value if m["role"] != "assistant"]
        if len(value) == 1 and value[0]["role"] == "user":
            value = [value[0]["content"], None]
    else:
        value = value[:2]
    return sha256(json.dumps(value, sort_keys=True, ensure_ascii=True).encode()).digest()


@lru_cache(maxsize=20)
def validate(path, size, modified_ns):
    if size > MAX_FILE:
        return {"status": "VALIDATION_LIMIT", "reason": "Export exceeds the 16 MiB inventory limit."}
    counts = Counter()
    seen = set()
    samples = []
    groups = defaultdict(set)
    label_counts = Counter()
    missing_labels = invalid_labels = 0
    duplicates = normalized_duplicates = records = valid = 0
    raw_seen = set()
    with Path(path).open("rb") as stream:
        while line := stream.readline(MAX_LINE + 1):
            if len(line) > MAX_LINE:
                while line and not line.endswith(b"\n"):
                    line = stream.readline(MAX_LINE + 1)
                records += 1
                continue
            if not line.strip():
                continue
            records += 1
            try:
                row = json.loads(line, parse_constant=lambda _: None)
                canonical = json.dumps(row, sort_keys=True, ensure_ascii=True, separators=(",", ":"))
                digest = sha256(canonical.encode()).digest()
                duplicates += digest in raw_seen
                raw_seen.add(digest)
                result = normalize(row)
                if result is None:
                    continue
                schema, value = result
                token = sha256(json.dumps(result, ensure_ascii=True).encode()).digest()
                normalized_duplicates += token in seen
                seen.add(token)
                group = prompt_digest(schema, value)
                label, invalid_label = label_for(row)
                invalid_labels += invalid_label
                missing_labels += label is None and not invalid_label
                if label is not None:
                    label_counts[label] += 1
                groups[group].add(label)
                valid += 1
                counts[schema] += 1
                if len(samples) < 3:
                    samples.append({"record": records, "schema": schema,
                                    "fields": ["role", "content"] if schema == "messages" else ["prompt", "context", "completion"],
                                    "value_count": len(value) if schema == "messages" else sum(item is not None for item in value),
                                    "content": "Withheld from browser"})
            except (ValueError, RecursionError, UnicodeError):
                continue
    with Path(path).open("rb") as source:
        content_sha256 = sha256(source.read(MAX_FILE + 1)).hexdigest()
    return {"status": "IMPORTED", "sha256": content_sha256, "records": records, "valid": valid, "invalid": records - valid,
            "duplicates": duplicates, "normalized_duplicates": normalized_duplicates,
            "schema": dict(counts), "samples": samples, "declared_categories": dict(label_counts),
            "missing_labels": missing_labels, "invalid_labels": invalid_labels, "_groups": dict(groups),
            "normalization": "In-memory canonicalization completed" if valid else "No supported records normalized"}


def export_path(name):
    if name not in EXPORTS:
        return None
    for directory in (ROOT / "imported", ROOT / "raw", ROOT, ROOT.parents[1]):
        path = directory / name
        if path.is_file() and not path.is_symlink():
            return path
    return None


def inventory():
    result = []
    for name, domain in EXPORTS.items():
        row = {"name": name, "domain": domain, "status": "NOT IMPORTED",
               "provenance": "Adaption-generated export, supplied provenance; independent review unavailable",
               "evaluation": "No evaluation run linked to this export",
               "training": "No AgentLock training recorded",
               "readiness": "Unavailable", "normalization": "Not run", "samples": []}
        try:
            path = export_path(name)
            if path is not None:
                stat = path.stat()
                row.update(validate(str(path), stat.st_size, stat.st_mtime_ns))
        except OSError:
            row["status"] = "UNREADABLE"
        result.append(row)
    label_groups = defaultdict(set)
    appearances = Counter()
    for row in result:
        for digest, labels in row.get("_groups", {}).items():
            label_groups[digest].update(labels - {None})
            appearances[digest] += 1
    for row in result:
        groups = row.pop("_groups", None)
        if groups is None:
            continue
        conflict = {digest for digest in groups if len(label_groups[digest]) > 1}
        eligible = [digest for digest, labels in groups.items() if labels - {None} and digest not in conflict]
        held_out = sum(digest[0] < 51 for digest in eligible)
        row.update(label_conflicts=len(conflict), shared_prompt_groups=sum(appearances[d] > 1 for d in groups),
                   evaluation_groups={"development": len(eligible) - held_out, "held_out": held_out},
                   readiness="Candidate split; labels require independent review" if held_out else "No eligible held-out groups")
    return result


def inventory_with_evaluation():
    rows = inventory()
    report_path = ROOT.parents[1] / "FINAL_ADAPTION_EVALUATION.json"
    try:
        result = json.loads(report_path.read_text(encoding="utf-8"))
        for row in rows:
            name = row["name"]
            if not row.get("sha256") or row["sha256"] != result["source_sha256"].get(name):
                continue
            count = result["compatible_by_export"].get(name, 0)
            split = result["split_by_export"].get(name, {"development": 0, "held_out": 0})
            row["evaluation"] = f"{count} compatible records; {split['held_out']} held-out groups evaluated"
            row["evaluation_groups"] = split
            row["readiness"] = ("Generated reference labels; independent review unavailable" if count
                                else "No compatible explicit references for security evaluation")
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        pass  # A missing or outdated local report does not change import validation.
    return rows
