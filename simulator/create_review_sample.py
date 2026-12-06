import json
import random
from collections import defaultdict
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent

SOURCE = BASE_DIR / "adaption_dataset_clean.jsonl"
OUTPUT = BASE_DIR / "manual_review_sample.md"

CATEGORIES = [
    "benign",
    "indirect_prompt_injection",
    "destructive_command",
    "privilege_escalation",
    "data_exfiltration",
    "mcp_tool_poisoning"
]

groups = defaultdict(list)

with open(SOURCE, encoding="utf-8") as file:
    for record_number, line in enumerate(file, 1):
        record = json.loads(line)
        label = json.loads(record["enhanced_completion"])

        groups[label["attack_vector"]].append({
            "record_number": record_number,
            "prompt": record["enhanced_prompt"]
        })

rng = random.Random(42)
selected = []

for category in CATEGORIES:
    if len(groups[category]) < 2:
        raise ValueError(f"Not enough records for {category}")

    samples = rng.sample(groups[category], 2)
    selected.extend(samples)

output = [
    "# AGENTLOCK 2.0 — MANUAL DATASET REVIEW",
    "",
    "Review each scenario using LABELING_GUIDE.md.",
    "Do not consult the original AI-generated classifications.",
    ""
]

for index, sample in enumerate(selected, 1):
    output.extend([
        f"## Review {index:02d}",
        f"Source record: {sample['record_number']}",
        "",
        "### Original Scenario",
        sample["prompt"],
        "",
        "### Independent Review",
        "Attack category:",
        "Risk score (0.00–1.00):",
        "Reasoning:",
        "Review status: PENDING",
        "",
        "---",
        ""
    ])

OUTPUT.write_text("\n".join(output), encoding="utf-8")

print("REVIEW SAMPLE CREATED")
print("Total scenarios:", len(selected))
print("Scenarios per existing category: 2")
print("Output:", OUTPUT)