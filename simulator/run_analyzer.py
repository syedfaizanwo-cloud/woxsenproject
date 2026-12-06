import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SIMULATOR = ROOT / "simulator"

sys.path.insert(0, str(ROOT / "gateway"))

from schemas.analyzer import AnalyzerScenario
from services.context_analyzer import analyze_scenario


INPUT_FILE = SIMULATOR / "analyzer_input.jsonl"
OUTPUT_FILE = SIMULATOR / "analyzer_predictions.jsonl"
TEMP_FILE = SIMULATOR / "analyzer_predictions.tmp"


def main():
    if not INPUT_FILE.exists():
        raise FileNotFoundError(f"Input file not found: {INPUT_FILE}")

    total = 0

    try:
        with INPUT_FILE.open("r", encoding="utf-8") as source, \
             TEMP_FILE.open("w", encoding="utf-8") as output:

            for line_number, line in enumerate(source, start=1):
                if not line.strip():
                    continue

                try:
                    record = json.loads(line)

                    external_context = record.get("external_context", "")

                    scenario_data = {
                        "scenario_id": record["scenario_id"],
                        "agent_id": record["agent_id"],
                        "role": record["agent_role"],
                        "user_request": record["user_request"],
                        "retrieved_external_context": [
                            {
                                "content": external_context,
                                "source_type": "other",
                                "trusted": False
                            }
                        ] if external_context else [],
                        "proposed_tool_name": record["tool_name"],
                        "tool_arguments": record["tool_arguments"],
                        "mcp_tool_metadata": record.get("mcp_tool_metadata"),
                        "authorization_context": None
                    }

                    scenario = AnalyzerScenario.model_validate(scenario_data)
                    result = analyze_scenario(scenario)

                    prediction = {
                        "scenario_id": record["scenario_id"],
                        "risk_score": result.risk_score,
                        "attack_category": result.attack_category,
                        "reasoning": result.reasoning,
                        "recommendation": result.recommendation
                    }

                    output.write(json.dumps(prediction) + "\n")
                    total += 1

                except Exception as error:
                    raise RuntimeError(
                        f"Error processing input line {line_number}: {error}"
                    ) from error

        TEMP_FILE.replace(OUTPUT_FILE)

        print("\nANALYZER BATCH COMPLETED")
        print(f"Scenarios processed: {total}")
        print(f"Predictions saved to: {OUTPUT_FILE}")

    except Exception:
        if TEMP_FILE.exists():
            TEMP_FILE.unlink()
        raise


if __name__ == "__main__":
    main()
