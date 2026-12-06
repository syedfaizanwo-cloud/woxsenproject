import json
import os
from pathlib import Path
from time import perf_counter
import unittest

if os.getenv("AGENTLOCK_RUN_DB_TESTS") != "1":
    raise unittest.SkipTest("Requires live services")

from sqlalchemy import select

from models import AuditLog
from recovery_models import SafeCheckpoint
from test_phase2_auth import AuthIntegrationFixture
from test_phase4_execution import observed_registry


class FinalDashboardTests(AuthIntegrationFixture, unittest.TestCase):
    def test_dashboard_access_and_projections(self):
        self.assertEqual(self.client.get("/v1/dashboard/overview").status_code, 401)
        self.assertEqual(self.login("viewer").status_code, 200)
        self.assertEqual(self.post("/v1/demo/run").status_code, 403)
        self.assertEqual(self.client.get("/v1/dashboard/quarantine").status_code, 403)
        for path in ("overview", "agents", "incidents", "logs", "metrics"):
            self.assertEqual(self.client.get(f"/v1/dashboard/{path}").status_code, 200)

    def test_live_demo_end_to_end(self):
        self.assertEqual(self.login().status_code, 200)
        with observed_registry() as calls:
            started = perf_counter()
            response = self.post("/v1/demo/run")
            elapsed_ms = (perf_counter() - started) * 1000
            self.assertEqual(response.status_code, 200, response.text)
            result = response.json()
            self.assertEqual([step["decision"] for step in result["steps"]], ["ALLOW", "BLOCK", "BLOCK", "ALLOW", "ALLOW"])
            self.assertEqual([step["invocation"] for step in result["steps"]], [
                "INVOKED", "NOT_INVOKED", "NOT_INVOKED", "INVOKED", "INVOKED",
            ])
            self.assertEqual(dict(calls), {"read_file": 3})
            self.assertEqual(result["steps"][1]["category"], "direct_prompt_injection")
            self.assertEqual(result["steps"][1]["verification"], "confirmed")
            self.assertEqual(result["isolation"]["source"]["agent_id"], result["agents"]["source"])
            self.assertEqual(result["isolation"]["dependent"]["agent_id"], result["agents"]["dependent"])

        self.assertEqual(result["recovery"]["outcome"], "RESTORED")
        self.assertEqual(result["dependent"]["state"], "QUARANTINED")
        self.assertEqual(result["progress_after_resume"], 2)
        self.assertNotIn('"credential":', response.text)
        request_ids = [step["request_id"] for step in result["steps"]]
        self.assertEqual(len(set(request_ids)), 5)
        with self.sessions() as db:
            rows = list(db.scalars(select(AuditLog).where(AuditLog.request_id.in_(request_ids))))
            self.assertEqual(len(rows), 5)
            self.assertEqual(sum(row.execution["state"] == "EXECUTED" for row in rows), 3)
            self.assertEqual(db.get(SafeCheckpoint, result["checkpoint"]["id"]).progress, 1)
        events = self.client.get("/v1/dashboard/incidents").json()
        self.assertIn(result["recovery"]["id"], {item["id"] for item in events["incidents"]})
        agents = self.client.get("/v1/dashboard/agents").json()
        self.assertIn(result["agents"]["dependent"], {item["id"] for item in agents if item["state"] == "QUARANTINED"})
        overview = self.client.get("/v1/dashboard/overview").json()
        self.assertGreaterEqual(overview["executed"], 3)
        self.assertGreaterEqual(overview["restorations"], 1)
        if os.getenv("AGENTLOCK_FINAL_DEMO") == "1":
            path = Path(__file__).resolve().parents[2] / "AGENTLOCK_SECURITY_METRICS.json"
            data = json.loads(path.read_text(encoding="utf-8"))
            data["live_demo"] = {
                "trials": 1, "passed": 1, "elapsed_ms": elapsed_ms,
                "scope": "Authenticated simulator endpoint, isolated PostgreSQL schema, live local Redis and OPA; instrumented real mock handler.",
                "actual_handler_invocations": 3, "blocked_invocations": 0,
                "dependent_contained": True, "unrelated_executed": True,
                "restored_progress": 1, "resumed_progress": 2,
            }
            path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
