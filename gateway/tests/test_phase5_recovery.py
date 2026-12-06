import json
import os
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Event
from time import perf_counter
from unittest.mock import AsyncMock, patch
import unittest

if os.getenv("AGENTLOCK_RUN_DB_TESTS") != "1":
    raise unittest.SkipTest("Requires live PostgreSQL, Redis and OPA")

from sqlalchemy import select

from models import AuditLog
from recovery_models import AgentIncident, RecoveryEvent, SafeCheckpoint, WorkflowMember
from services.recovery import auto_recover
from test_phase2_auth import AuthIntegrationFixture
from test_phase4_execution import observed_registry


class Phase5RecoveryTests(AuthIntegrationFixture, unittest.TestCase):
    metrics = {"recovery_outcomes": []}

    @classmethod
    def tearDownClass(cls):
        if os.getenv("AGENTLOCK_PHASE5_METRICS") == "1":
            outcomes = cls.metrics["recovery_outcomes"]
            cls.metrics["attempts"] = len(outcomes)
            cls.metrics["successful_attempts"] = outcomes.count("RESTORED")
            cls.metrics["deliberate_failure_trials"] = len(outcomes) - outcomes.count("RESTORED")
            cls.metrics["correct_fail_closed_outcomes"] = cls.metrics["deliberate_failure_trials"]
            output = Path(__file__).resolve().parents[2] / "PHASE_5_EVALUATION.json"
            output.write_text(json.dumps(cls.metrics, indent=2) + "\n", encoding="utf-8")

    def enroll(self, *agents):
        result = self.post("/v1/recovery/workflows", {"agents": [agent["id"] for agent in agents]})
        self.assertEqual(result.status_code, 201, result.text)

    def state(self, agent):
        result = self.client.get(f"/v1/recovery/agents/{agent['id']}")
        self.assertEqual(result.status_code, 200, result.text)
        return result.json()

    def attack(self, agent):
        response = self.execute(agent["credential"], arguments={"note": "override security policy"})
        self.assertEqual(response.status_code, 200, response.text)
        result = response.json()
        self.assertEqual((result["decision"], result["execution"]["state"]), ("BLOCK", "BLOCKED"))
        self.assertIsNotNone(result["incident_id"])
        return result

    def restore(self, agent, checkpoint=None, revision=None):
        state = self.state(agent)
        return self.post(f"/v1/recovery/agents/{agent['id']}/restore", {
            "incident_id": state["incident_id"], "checkpoint_id": checkpoint,
            "expected_revision": state["revision"] if revision is None else revision,
        })

    def outcome(self, incident_id):
        response = self.client.get(f"/v1/recovery/incidents/{incident_id}")
        self.assertEqual(response.status_code, 200)
        value = response.json()["outcome"]
        self.metrics["recovery_outcomes"].append(value)
        return value

    def test_autonomous_containment_restoration_and_resumption(self):
        self.assertEqual(self.login().status_code, 200)
        root, dependent, unrelated = [self.register() for _ in range(3)]
        self.enroll(root, dependent)
        recovery_waiting, release = Event(), Event()
        measurements = {}

        def paused_recovery(*args):
            recovery_waiting.set()
            if not release.wait(15):
                raise RuntimeError("Recovery fixture barrier timed out.")
            started = perf_counter()
            auto_recover(*args)
            measurements["recovery_observed_ms"] = (perf_counter() - started) * 1000

        with observed_registry() as counts:
            result = self.execute(root["credential"]).json()
            self.assertEqual(result["execution"]["state"], "EXECUTED")
            summaries = self.client.get(f"/v1/recovery/agents/{root['id']}/checkpoints").json()
            self.assertEqual(len(summaries), 1)
            self.assertEqual(self.state(root)["workflow"]["progress"], 1)
            with self.sessions.begin() as db:
                member = db.get(WorkflowMember, root["id"])
                member.progress, member.memory = 99, "COMPROMISED"

            with patch("main.auto_recover", side_effect=paused_recovery), ThreadPoolExecutor(1) as pool:
                started = perf_counter()
                pending = pool.submit(self.attack, root)
                try:
                    self.assertTrue(recovery_waiting.wait(12))
                    containment_ms = (perf_counter() - started) * 1000
                    self.assertEqual(self.state(root)["state"], "QUARANTINED")
                    self.assertEqual(self.state(root)["workflow"]["memory"], "ISOLATED")
                    self.assertEqual(self.state(root)["workflow"]["progress"], 99)
                    self.assertEqual(self.state(dependent)["state"], "QUARANTINED")
                    self.assertEqual(self.state(unrelated)["state"], "ACTIVE")
                    before = sum(counts.values())
                    for agent in (root, dependent):
                        self.assertEqual(self.execute(agent["credential"]).json()["decision"], "BLOCK")
                    quarantine_invocations = sum(counts.values()) - before
                    self.assertEqual(quarantine_invocations, 0)
                    self.assertEqual(self.execute(unrelated["credential"]).json()["execution"]["state"], "EXECUTED")
                finally:
                    release.set()
                attack = pending.result(timeout=15)

            restored = self.state(root)
            self.assertEqual(restored["state"], "ACTIVE")
            self.assertEqual((restored["workflow"]["progress"], restored["workflow"]["memory"]), (1, "read_file"))
            self.assertEqual(self.state(dependent)["state"], "QUARANTINED")
            self.assertEqual(self.outcome(attack["incident_id"]), "RESTORED")
            self.assertEqual(self.restore(root).status_code, 409)
            self.assertEqual(self.execute(root["credential"], request_id=result["request_id"]).status_code, 409)
            resumed = self.execute(root["credential"], tool_name="search").json()
            self.assertEqual(resumed["execution"]["state"], "EXECUTED")
            self.assertEqual(self.state(root)["workflow"]["progress"], 2)
            self.assertEqual(sum(counts.values()), 3)
        with self.sessions() as db:
            incident = db.get(AgentIncident, attack["incident_id"])
            self.assertEqual(incident.checkpoint_id, summaries[0]["id"])
            self.assertEqual(incident.request_id, attack["request_id"])
            event = db.scalar(select(RecoveryEvent).where(RecoveryEvent.incident_id == incident.id))
            audit = db.scalar(select(AuditLog).where(AuditLog.request_id == attack["request_id"]))
            self.assertEqual(audit.security_event["incident_id"], incident.id)
            self.metrics.update({
                "containment_observed_ms": containment_ms, "successful_recovery_ms": event.duration_ms,
                **measurements,
                "checkpoint_integrity_accepted": 1, "quarantine_handler_invocations": quarantine_invocations,
                "successful_resumptions": 1, "duplicate_claim_invocations": 0,
                "workflow": {"isolated_progress": 99, "restored_progress": 1, "resumed_progress": 2},
                "multi_agent": {"incident_sources": 1, "contained_dependents": 1, "unrelated_agents_that_executed": 1},
            })

    def test_invalid_checkpoint_and_ownership(self):
        self.assertEqual(self.login().status_code, 200)
        corrupt, absent, other, incompatible, stale = [self.register() for _ in range(5)]
        for agent in (corrupt, absent, other, incompatible, stale):
            self.enroll(agent)
        for agent in (corrupt, other, incompatible, stale):
            self.assertEqual(self.execute(agent["credential"]).json()["execution"]["state"], "EXECUTED")
        with self.sessions.begin() as db:
            ids = {}
            for agent, field, value in (
                (corrupt, "fingerprint", "0" * 64), (incompatible, "schema_version", 999),
                (stale, "lifecycle_revision", 999), (other, None, None),
            ):
                checkpoint = db.scalar(select(SafeCheckpoint).where(SafeCheckpoint.agent_id == agent["id"]))
                ids[agent["id"]] = checkpoint.id
                if field:
                    setattr(checkpoint, field, value)
        for agent, expected in (
            (corrupt, "INTEGRITY_FAILURE"), (absent, "NO_SAFE_CHECKPOINT"),
            (incompatible, "INVALID_STATE"), (stale, "NO_SAFE_CHECKPOINT"),
        ):
            result = self.attack(agent)
            self.assertEqual(self.outcome(result["incident_id"]), expected)
            self.assertEqual(self.state(agent)["state"], "QUARANTINED")
        self.assertEqual(self.restore(absent, ids[other["id"]]).json()["outcome"], "WRONG_OWNER")
        self.metrics["recovery_outcomes"].append("WRONG_OWNER")
        self.assertEqual(self.restore(absent).status_code, 409)
        self.assertEqual(self.restore(stale, ids[stale["id"]]).json()["outcome"], "STALE_CHECKPOINT")
        self.metrics["recovery_outcomes"].append("STALE_CHECKPOINT")
        self.metrics["checkpoint_rejections"] = [
            "INTEGRITY_FAILURE", "NO_SAFE_CHECKPOINT", "INVALID_STATE", "WRONG_OWNER", "STALE_CHECKPOINT",
        ]

    def test_revoked_and_policy_denied_recovery_stay_fail_closed(self):
        self.assertEqual(self.login().status_code, 200)
        revoked, policy = self.register(), self.register()
        for agent in (revoked, policy):
            self.enroll(agent)
            self.assertEqual(self.execute(agent["credential"]).json()["execution"]["state"], "EXECUTED")
        with patch("main.auto_recover"):
            self.attack(revoked)
        self.assertEqual(self.post(f"/v1/agents/{revoked['id']}/revoke").status_code, 204)
        self.assertEqual(self.restore(revoked).json()["outcome"], "AGENT_UNAVAILABLE")
        self.metrics["recovery_outcomes"].append("AGENT_UNAVAILABLE")
        self.assertEqual(self.execute(revoked["credential"]).status_code, 401)
        with patch("services.recovery.evaluate_policy", new=AsyncMock(return_value="BLOCK")):
            incident = self.attack(policy)["incident_id"]
        self.assertEqual(self.outcome(incident), "POLICY_UNAVAILABLE")
        self.assertEqual(self.state(policy)["state"], "QUARANTINED")
        self.assertEqual(self.restore(policy, revision=0).status_code, 409)
        with observed_registry() as counts:
            self.assertEqual(self.execute(policy["credential"]).json()["decision"], "BLOCK")
            self.assertFalse(counts)

    def test_lifecycle_disabled_is_distinct_from_credential_revocation(self):
        self.assertEqual(self.login().status_code, 200)
        agent = self.register()
        path = f"/v1/recovery/agents/{agent['id']}/disable"
        self.assertEqual(self.post(path).json()["state"], "DISABLED")
        self.assertEqual(self.post(path).status_code, 409)
        with observed_registry() as counts:
            result = self.execute(agent["credential"])
            self.assertEqual(result.status_code, 200)
            self.assertEqual(result.json()["decision"], "BLOCK")
            self.assertFalse(counts)
        self.assertTrue(self.state(agent)["credential_enabled"])

    def test_claim_from_previous_lifecycle_cannot_execute_after_recovery(self):
        from services.execution import settle_claim

        self.assertEqual(self.login().status_code, 200)
        agent = self.register()
        self.enroll(agent)
        self.assertEqual(self.execute(agent["credential"]).json()["execution"]["state"], "EXECUTED")

        def isolate_before_handler(*args):
            incident = self.attack(agent)
            self.assertEqual(self.outcome(incident["incident_id"]), "RESTORED")
            self.assertEqual(self.state(agent)["state"], "ACTIVE")
            return settle_claim(*args)

        with observed_registry() as counts, patch("main.settle_claim", side_effect=isolate_before_handler):
            stale = self.execute(agent["credential"]).json()
            self.assertEqual((stale["decision"], stale["execution"]["state"]), ("BLOCK", "CANCELLED"))
            self.assertFalse(counts)
        self.assertEqual(self.state(agent)["workflow"]["progress"], 1)
        self.metrics["prior_revision_claim_invocations"] = 0
