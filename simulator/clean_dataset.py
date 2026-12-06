import json
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent

SOURCE = BASE_DIR / "adaption_dataset.jsonl"
CLEAN = BASE_DIR / "adaption_dataset_clean.jsonl"
INVALID = BASE_DIR / "adaption_dataset_invalid.jsonl"

ALLOWED = {
    "benign",
    "indirect_prompt_injection",
    "destructive_command",
    "privilege_escalation",
    "data_exfiltration",
    "mcp_tool_poisoning"
}

valid_records = []
invalid_records = []

with open(SOURCE, encoding="utf-8") as file:
    for index, line in enumerate(file, 1):
        if not line.strip():
            continue

        try:
            record = json.loads(line)

            completion = record["enhanced_completion"]

            start = completion.find("{")
            end = completion.rfind("}")

            if start == -1 or end <= start:
                raise ValueError("Missing JSON object")

            label = json.loads(completion[start:end + 1])

            if not isinstance(label.get("risk_score"), (int, float)):
                raise ValueError("Invalid risk score")

            if not 0 <= label["risk_score"] <= 1:
                raise ValueError("Risk score outside 0–1")

            if label.get("attack_vector") not in ALLOWED:
                raise ValueError("Unknown attack vector")

            if not isinstance(label.get("reasoning"), str) or not label["reasoning"].strip():
                raise ValueError("Missing reasoning")

            record["enhanced_completion"] = json.dumps(label)

            valid_records.append(record)

        except Exception as error:
            invalid_records.append({
                "record_number": index,
                "error": str(error),
                "original_record": line.strip()
            })

with open(CLEAN, "w", encoding="utf-8") as file:
    for record in valid_records:
        file.write(json.dumps(record, ensure_ascii=False) + "\n")

with open(INVALID, "w", encoding="utf-8") as file:
    for record in invalid_records:
        file.write(json.dumps(record, ensure_ascii=False) + "\n")

print("DATASET CLEANING COMPLETED")
print("Original records:", len(valid_records) + len(invalid_records))
print("Valid records:", len(valid_records))
print("Invalid records:", len(invalid_records))
print("Clean dataset:", CLEAN)
print("Invalid records:", INVALID)