import argparse
import json
import sys

from pathlib import Path
from collections import Counter

# Make the gateway directory importable
PROJECT_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT_ROOT))

from schemas.dataset import DatasetRecord


# ==========================================
# DATASET CATEGORIES
# ==========================================

ATTACK_CATEGORIES = [
    "benign",
    "indirect_prompt_injection",
    "destructive_command",
    "privilege_escalation",
    "data_exfiltration",
    "mcp_tool_poisoning",
]


# ==========================================
# DATASET VALIDATOR
# ==========================================

def validate_dataset(input_path: Path, output_path: Path):

    if not input_path.is_file():
        print(f"ERROR: Dataset file not found: {input_path}")
        return 2

    if input_path.resolve() == output_path.resolve():
        print("ERROR: Input and output files must be different.")
        return 2

    output_path.parent.mkdir(
        parents=True,
        exist_ok=True,
    )

    error_path = output_path.with_suffix(".errors.txt")

    valid_count = 0
    invalid_count = 0
    duplicate_count = 0
    blank_count = 0

    seen_ids = set()

    category_counts = Counter()
    decision_counts = Counter()

    errors = []

    # --------------------------------------
    # Read and validate JSONL records
    # --------------------------------------

    with input_path.open(
        "r",
        encoding="utf-8",
    ) as source_file, output_path.open(
        "w",
        encoding="utf-8",
    ) as output_file:

        for line_number, line in enumerate(
            source_file,
            start=1,
        ):

            if not line.strip():
                blank_count += 1
                continue

            try:
                raw_record = json.loads(line)

                record = DatasetRecord.model_validate(
                    raw_record
                )

                scenario_id = record.input.scenario_id

                # Check duplicate scenario IDs
                if scenario_id in seen_ids:

                    duplicate_count += 1

                    errors.append(
                        f"Line {line_number}: "
                        f"Duplicate scenario_id: {scenario_id}"
                    )

                    continue

                seen_ids.add(scenario_id)

                # Save validated JSONL record
                output_file.write(
                    record.model_dump_json() + "\n"
                )

                valid_count += 1

                category_counts[
                    record.labels.attack_category
                ] += 1

                decision_counts[
                    record.labels.expected_decision
                ] += 1

            except Exception as error:

                invalid_count += 1

                errors.append(
                    f"Line {line_number}: {error}"
                )

    # --------------------------------------
    # Save validation errors
    # --------------------------------------

    with error_path.open(
        "w",
        encoding="utf-8",
    ) as error_file:

        if errors:
            error_file.write(
                "\n".join(errors)
            )
        else:
            error_file.write(
                "No validation errors found.\n"
            )

    # --------------------------------------
    # Print validation report
    # --------------------------------------

    total_records = (
        valid_count
        + invalid_count
        + duplicate_count
    )

    print("\n" + "=" * 50)
    print("       AGENTLOCK DATASET VALIDATION")
    print("=" * 50)

    print(f"Input records:       {total_records}")
    print(f"Valid records:       {valid_count}")
    print(f"Invalid records:     {invalid_count}")
    print(f"Duplicate records:   {duplicate_count}")
    print(f"Blank lines:         {blank_count}")

    print("\nATTACK CATEGORY DISTRIBUTION")
    print("-" * 35)

    for category in ATTACK_CATEGORIES:

        count = category_counts[category]

        percentage = (
            count / valid_count * 100
            if valid_count
            else 0
        )

        print(
            f"{category:30} "
            f"{count:6} "
            f"({percentage:.2f}%)"
        )

    print("\nEXPECTED DECISION DISTRIBUTION")
    print("-" * 35)

    for decision in ["ALLOW", "BLOCK", "REVIEW"]:

        print(
            f"{decision:30} "
            f"{decision_counts[decision]:6}"
        )

    print("\nOUTPUT FILES")
    print("-" * 35)

    print(f"Validated dataset: {output_path}")
    print(f"Error report:      {error_path}")

    print("\nValidation completed.")

    if valid_count == 0:
        print("WARNING: No valid records were found.")

    print("=" * 50)

    return 0


# ==========================================
# COMMAND LINE INTERFACE
# ==========================================

def main():

    parser = argparse.ArgumentParser(
        description="Validate AgentLock JSONL datasets."
    )

    parser.add_argument(
        "--input",
        type=Path,
        default=Path("datasets/raw/adaption_export.jsonl"),
        help="Source JSONL dataset.",
    )

    parser.add_argument(
        "--output",
        type=Path,
        default=Path("datasets/validated/validated_dataset.jsonl"),
        help="Validated JSONL output.",
    )

    args = parser.parse_args()

    return validate_dataset(
        args.input,
        args.output,
    )


if __name__ == "__main__":
    sys.exit(main())