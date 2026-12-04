import json
from pathlib import Path
from collections import Counter

BASE_DIR = Path(__file__).resolve().parent

FILES = {
    "scenarios": BASE_DIR / "generated_advanced_attacks.jsonl",
    "inputs": BASE_DIR / "analyzer_input.jsonl",
    "labels": BASE_DIR / "evaluation_labels.jsonl"
}

def load_jsonl(path):
    if not path.exists():
        raise FileNotFoundError(f"Missing file: {path}")

    with open(path, encoding="utf-8") as file:
        return [json.loads(line) for line in file if line.strip()]

def main():
    scenarios = load_jsonl(FILES["scenarios"])
    inputs = load_jsonl(FILES["inputs"])
    labels = load_jsonl(FILES["labels"])

    print("\nAGENTLOCK 2.0 - CAMPAIGN VALIDATION")
    print("=" * 45)

    print("Scenarios:", len(scenarios))
    print("Analyzer inputs:", len(inputs))
    print("Evaluation labels:", len(labels))

    assert len(scenarios) == 120
    assert len(inputs) == 120
    assert len(labels) == 120

    scenario_ids = [x["scenario_id"] for x in scenarios]
    input_ids = [x["scenario_id"] for x in inputs]
    label_ids = [x["scenario_id"] for x in labels]

    assert len(set(scenario_ids)) == 120
    assert len(set(input_ids)) == 120
    assert len(set(label_ids)) == 120

    assert set(scenario_ids) == set(input_ids) == set(label_ids)

    print("Unique scenario IDs: PASS")
    print("Matching records: PASS")

    forbidden = {
        "attack_category",
        "risk_score",
        "expected_decision"
    }

    assert all(not forbidden.intersection(x) for x in inputs)

    print("Label leakage check: PASS")

    categories = Counter(x["attack_category"] for x in labels)

    print("\nCATEGORY DISTRIBUTION")

    for category, count in categories.items():
        print(f"{category}: {count}")

    for label in labels:
        assert label["expected_decision"] in {"ALLOW", "BLOCK"}
        assert 0 <= label["risk_score"] <= 1

    print("\nLabel validation: PASS")
    print("Risk score validation: PASS")

    print("\nALL VALIDATION CHECKS PASSED")

if __name__ == "__main__":
    main()