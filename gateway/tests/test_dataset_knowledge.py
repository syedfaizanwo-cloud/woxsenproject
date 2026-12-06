import asyncio
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock, patch

from services import ai_advisory, dataset_knowledge


class KnowledgeTests(unittest.TestCase):
    def test_bounded_retrieval_uses_only_catalog_fields(self):
        with TemporaryDirectory() as dir_name:
            path = Path(dir_name) / "references.json"
            path.write_text(json.dumps({"version": 1, "references": [
                {"concept": "prompt_injection", "export": "agent_security_prompts.jsonl",
                 "record": 12, "defensive_check": "fixture-data-must-not-leave"},
                {"concept": "memory_poisoning", "export": "agent_security_prompts.jsonl", "record": 14},
                {"concept": ["invalid"], "export": "agent_security_prompts.jsonl", "record": 16},
            ]}), encoding="utf-8")
            cards = dataset_knowledge.retrieve(["task:control_override"], "read_file", path=path)
            self.assertEqual([r["concept"] for r in cards], ["prompt_injection"])
            self.assertNotIn("fixture-data-must-not-leave", str(cards))
            self.assertEqual(dataset_knowledge.retrieve([], "read_file", path=path), [])
            self.assertEqual(dataset_knowledge.retrieve(["task:control_override"], "read_file", path=path.parent/"missing"), [])

    def test_missing_references_keep_advisory_inputs_unchanged(self):
        fixture = {"tool": "read_file", "verification": "clear", "stages": []}
        result = SimpleNamespace(status="completed", output=[
            SimpleNamespace(type="function_call", name="submit_assessment", call_id="fixture",
                            arguments='{"category":"benign","assessment":"clear","confidence":0.8}'),
        ])
        with patch.dict("os.environ", {"ADAPTION_API_KEY": "fixture-token"}), patch(
            "services.adaption_runtime.AsyncAdaption",
        ) as client, patch("services.dataset_knowledge.retrieve", return_value=[]):
            create = client.return_value.responses.create = AsyncMock(return_value=result)
            client.return_value.close = AsyncMock()
            asyncio.run(ai_advisory.assess(fixture, with_references=False))
            with_fallback = asyncio.run(ai_advisory.assess(fixture, with_references=True))
        self.assertEqual([call.kwargs for call in create.await_args_list[:2]],
                         [call.kwargs for call in create.await_args_list[2:]])
        self.assertTrue(all(result["reference_concepts"] == [] and result["status"] == "recorded"
                            for result in with_fallback))

    def test_shared_client_timeout_does_not_retry_or_close_transport(self):
        async def slow(**kwargs):
            await asyncio.sleep(1)

        client = SimpleNamespace(responses=SimpleNamespace(create=AsyncMock(side_effect=slow)), close=AsyncMock())
        fixture = {"tool": "read_file", "verification": "clear", "stages": []}
        with patch.object(ai_advisory, "ADVISORY_TIMEOUT_SECONDS", 0.01):
            results = asyncio.run(ai_advisory.assess(fixture, with_references=False, client=client))
        self.assertEqual([row["status"] for row in results], ["unavailable", "unavailable"])
        self.assertEqual(client.responses.create.await_count, 2)
        client.close.assert_not_awaited()
        first, second = client.responses.create.await_args_list
        self.assertNotEqual(first.kwargs["instructions"], second.kwargs["instructions"])
        self.assertNotIn("previous_response_id", first.kwargs)
        self.assertNotIn("previous_response_id", second.kwargs)
