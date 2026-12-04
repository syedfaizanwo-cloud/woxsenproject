import json
from collections import defaultdict

path = "simulator/adaption_dataset_clean.jsonl"

groups = defaultdict(list)

with open(path, encoding="utf-8") as file:
    for line in file:
        record = json.loads(line)
        label = json.loads(record["enhanced_completion"])

        category = label["attack_vector"]

        if len(groups[category]) < 2:
            groups[category].append((record, label))

for category, samples in groups.items():
    print("\n" + "=" * 60)
    print("CATEGORY:", category)

    for record, label in samples:
        print("\nUSER REQUEST:")
        print(record["enhanced_prompt"][:500])

        print("\nASSIGNED LABEL:")
        print(label)
