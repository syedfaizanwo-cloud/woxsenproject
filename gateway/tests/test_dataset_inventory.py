import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from services import dataset_inventory as datasets


class DatasetInventoryTests(unittest.TestCase):
    def test_missing_export_and_untrusted_import_metadata(self):
        with TemporaryDirectory() as folder:
            root = Path(folder) / "gateway" / "datasets"
            imported = root / "imported"
            imported.mkdir(parents=True)
            name = next(iter(datasets.EXPORTS))
            record = {"prompt": "never-return-this-text", "completion": "synthetic"}
            (imported / name).write_text(
                "\n".join((json.dumps(record), json.dumps(record), "malformed",
                           json.dumps({"messages": [{"role": "user", "content": "sample"}]}))),
                encoding="utf-8",
            )
            with patch.object(datasets, "ROOT", root):
                result = datasets.inventory()
        self.assertEqual(len(result), 5)
        first, *missing = result
        self.assertEqual((first["records"], first["valid"], first["invalid"]), (4, 3, 1))
        self.assertEqual((first["duplicates"], first["normalized_duplicates"]), (1, 1))
        self.assertEqual(first["schema"], {"prompt_completion": 2, "messages": 1})
        self.assertTrue(all(row["status"] == "NOT IMPORTED" and "records" not in row for row in missing))
        self.assertNotIn("never-return-this-text", str(result))

    def test_cross_export_conflicts_excluded_from_both_splits(self):
        with TemporaryDirectory() as folder:
            root = Path(folder) / "gateway" / "datasets"
            root.mkdir(parents=True)
            first, second, *_ = datasets.EXPORTS
            for name, label in ((first, "benign"), (second, "memory_poisoning")):
                (root / name).write_text(json.dumps({"prompt": "same fixture", "label": label}), encoding="utf-8")
            with patch.object(datasets, "ROOT", root):
                first_result, second_result, *_ = datasets.inventory()
        for result in (first_result, second_result):
            self.assertEqual(result["label_conflicts"], 1)
            self.assertEqual(result["shared_prompt_groups"], 1)
            self.assertEqual(result["evaluation_groups"], {"development": 0, "held_out": 0})

    def test_evaluation_conversion_requires_explicit_valid_labels(self):
        from scripts.evaluate_adaption_exports import candidate_record

        fixture = {"role": "developer", "tool": "read_file", "arguments": {"path": "reports/quarterly.txt"},
                   "category": "benign", "decision": "ALLOW"}
        self.assertIsNotNone(candidate_record({"evaluation": fixture}, "fixture-1"))
        self.assertIsNone(candidate_record({"prompt": "example", "completion": "ALLOW"}, "fixture-2"))
        self.assertIsNone(candidate_record({**fixture, "category": "invented"}, "fixture-3"))
