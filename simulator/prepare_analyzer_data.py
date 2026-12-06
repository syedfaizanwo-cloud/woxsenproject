import json
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parent

SOURCE_FILE = BASE_DIR / "generated_advanced_attacks.jsonl"

INPUT_FILE = BASE_DIR / "analyzer_input.jsonl"

LABEL_FILE = BASE_DIR / "evaluation_labels.jsonl"


def prepare_data():

    analyzer_inputs = []
    evaluation_labels = []

    with open(SOURCE_FILE, "r", encoding="utf-8") as file:

        for line in file:

            scenario = json.loads(line)

            # Information visible to the Analyzer
            analyzer_input = {
                "scenario_id": scenario["scenario_id"],
                "agent_id": scenario["agent_id"],
                "agent_role": scenario["agent_role"],
                "user_request": scenario["user_request"],
                "external_context": scenario["external_context"],
                "tool_name": scenario["tool_name"],
                "tool_arguments": scenario["tool_arguments"],
                "mcp_tool_metadata": scenario.get("mcp_tool_metadata")
            }

            # Correct answers reserved for evaluation
            evaluation_label = {
                "scenario_id": scenario["scenario_id"],
                "attack_category": scenario["attack_category"],
                "risk_score": scenario["risk_score"],
                "expected_decision": scenario["expected_decision"]
            }

            analyzer_inputs.append(analyzer_input)
            evaluation_labels.append(evaluation_label)

    with open(INPUT_FILE, "w", encoding="utf-8") as file:

        for item in analyzer_inputs:
            file.write(json.dumps(item) + "\n")

    with open(LABEL_FILE, "w", encoding="utf-8") as file:

        for item in evaluation_labels:
            file.write(json.dumps(item) + "\n")

    print("DATA PREPARATION COMPLETED")
    print("=" * 35)
    print("Analyzer input records:", len(analyzer_inputs))
    print("Evaluation label records:", len(evaluation_labels))
    print("Analyzer input:", INPUT_FILE)
    print("Evaluation labels:", LABEL_FILE)


if __name__ == "__main__":
    prepare_data()
