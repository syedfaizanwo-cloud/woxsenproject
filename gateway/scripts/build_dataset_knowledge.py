"""Build an ignored reference index and a manual-review queue from local exports."""
from collections import Counter
import json

from scripts.evaluate_adaption_exports import embedded_objects, enhanced_case
from services.dataset_inventory import EXPORTS, MAX_FILE, MAX_LINE, ROOT, export_path
from services.dataset_knowledge import CONCEPTS, INDEX


def build():
    overview = {}
    references = {}
    leads = {}
    strict = []
    for name in EXPORTS:
        path = export_path(name)
        if path is None or path.stat().st_size > MAX_FILE:
            continue
        prompt_counts, completion_counts = Counter(), Counter()
        total = tool_examples = 0
        with path.open("rb") as source:
            for number, line in enumerate(source, 1):
                if len(line) > MAX_LINE or not line.strip():
                    continue
                try:
                    row = json.loads(line)
                except (ValueError, RecursionError):
                    continue
                if not isinstance(row, dict):
                    continue
                prompt, completion = row.get("enhanced_prompt"), row.get("enhanced_completion")
                if not isinstance(prompt, str) or not isinstance(completion, str):
                    continue
                total += 1
                location = {"export": name, "record": number}
                prompt_text, completion_text = prompt.casefold(), completion.casefold()
                prompt_topics = {topic for topic, (terms, _) in CONCEPTS.items() if any(term in prompt_text for term in terms)}
                completion_topics = {topic for topic, (terms, _) in CONCEPTS.items() if any(term in completion_text for term in terms)}
                prompt_counts.update(prompt_topics)
                completion_counts.update(completion_topics)
                proposals = [obj for obj in embedded_objects(prompt)
                             if {"role", "tool_name", "arguments"} <= obj.keys()]
                tool_examples += bool(proposals or any(
                    "tool_name" in obj or "tool" in obj for obj in embedded_objects(completion)
                ))
                for topic in sorted(prompt_topics | completion_topics):
                    references.setdefault((topic, name), {"concept": topic, **location})
                for topic in sorted(prompt_topics & completion_topics):
                    leads.setdefault(topic, {
                        "request": {"source": location},
                        "context": {"prompt_concept": topic, "completion_mentions_concept": True},
                        "proposed_tool": None,
                        "expected_security_behavior": None, "attack_category": None,
                        "reference_evidence": {"source": location, "evidence": "Term appears in prompt and completion."},
                        "label_provenance": "Lexical review lead; no ground-truth label assigned.",
                        "human_review_status": "REQUIRES HUMAN REVIEW",
                    })
                case = enhanced_case(row, "review")
                if case is not None and len(strict) < 12:
                    strict.append({
                        "request": {"source": location, "role": case.role},
                        "context": {"prompt_concepts": sorted(prompt_topics)},
                        "proposed_tool": case.tool,
                        "expected_security_behavior": case.decision, "attack_category": case.category.value,
                        "reference_evidence": {"source": location, "evidence": "Explicit completion reference matches structured prompt request ID."},
                        "label_provenance": "Generated completion reference; original arguments remain at the local source.",
                        "human_review_status": "REQUIRES HUMAN REVIEW",
                    })
        overview[name] = {"rows": total, "prompt_concepts": dict(prompt_counts),
                          "completion_concepts": dict(completion_counts), "structured_tool_examples": tool_examples}

    INDEX.parent.mkdir(parents=True, exist_ok=True)
    INDEX.write_text(json.dumps({"version": 1, "references": list(references.values())}, indent=2) + "\n", encoding="utf-8")
    queue = [*strict, *leads.values()]
    (ROOT / "normalized" / "security_candidate_review.jsonl").write_text(
        "".join(json.dumps(item) + "\n" for item in queue), encoding="utf-8")
    return {"exports": overview, "reference_count": len(references), "candidate_count": len(queue),
            "explicit_generated_references": len(strict), "unlabeled_review_leads": len(leads)}


if __name__ == "__main__":
    print(json.dumps(build(), indent=2))
