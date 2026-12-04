import json

path = "simulator/adaption_dataset.jsonl"

with open(path, encoding="utf-8") as file:
    rows = [json.loads(line) for line in file if line.strip()]

invalid = []

for index, row in enumerate(rows, 1):
    completion = row.get("enhanced_completion", "")
    start = completion.find("{")
    end = completion.rfind("}")

    try:
        if start == -1 or end <= start:
            raise ValueError("No complete JSON object found")

        label = json.loads(completion[start:end + 1])

        required = {"risk_score", "attack_vector", "reasoning"}

        if not required.issubset(label):
            raise ValueError("Missing required label fields")

    except Exception as error:
        invalid.append((index, str(error), completion[:250]))

print("TOTAL RECORDS:", len(rows))
print("INVALID RECORDS:", len(invalid))
print("VALID RECORDS:", len(rows) - len(invalid))

print("\nFIRST 10 INVALID RECORDS")

for index, error, preview in invalid[:10]:
    print("\nRecord:", index)
    print("Error:", error)
    print("Preview:", repr(preview))