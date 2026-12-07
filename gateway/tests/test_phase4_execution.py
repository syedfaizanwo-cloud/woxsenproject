import asyncio
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from dataclasses import replace
from pathlib import Path
from statistics import mean
from threading import Lock
from time import perf_counter
from unittest.mock import AsyncMock, patch
from uuid import uuid4
import json
import math
import os
import socket
import subprocess
import sys
import tempfile
import time
import unittest

import httpx
from pydantic import ValidationError

from schemas.execution import ExecutionEvidence, ExecutionState
from schemas.gateway import GatewayRequest
from services import mock_tools
from services.execution import initial_execution, transition


def append_metrics(name, data):
    if os.getenv("AGENTLOCK_PHASE4_METRICS") == "1":
        path = Path(__file__).resolve().parents[2] / "PHASE_4_EVALUATION.json"
        result = json.loads(path.read_text(encoding="utf-8"))
        result[name] = data
        path.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")


class ExecutionUnitTests(unittest.TestCase):
    def test_invalid_transitions(self):
        for outcome in ("BLOCK", "QUARANTINE"):
            with self.assertRaises(ValueError):
                transition(initial_execution(outcome), ExecutionState.EXECUTING)
        with self.assertRaises(ValueError):
            transition(ExecutionEvidence(), ExecutionState.EXECUTED)

    def test_mock_plan_schema_and_integrity(self):
        req = GatewayRequest(request_id="fixture", tool_name="read_file")
        plan = mock_tools.plan_proposal(req, "developer")
        self.assertEqual(mock_tools.validate_plan(plan, "developer").operation, "read")
        with self.assertRaises(mock_tools.ProposalDenied):
            mock_tools.validate_plan(plan.model_copy(update={"fingerprint": "0" * 64}), "developer")
        with self.assertRaises(ValidationError):
            mock_tools.ReadArguments.model_validate({"operation": "write"})


@contextmanager
def observed_registry(handler=None):
    counts = Counter()
    lock = Lock()
    registry = {}

    def instrument(entry):
        async def observed(plan):
            with lock:
                counts[entry.name] += 1
            return await (handler or entry.handler)(plan)
        return replace(entry, handler=observed)

    for name, entry in mock_tools.REGISTRY.items():
        registry[name] = instrument(entry)
    with patch.object(mock_tools, "REGISTRY", registry):
        yield counts


if os.getenv("AGENTLOCK_RUN_DB_TESTS") == "1":
    from sqlalchemy import select, text
    from database import get_db
    from main import app
    from models import AuditLog
    from test_phase2_auth import AuthIntegrationFixture

    class Phase4ExecutionTests(AuthIntegrationFixture, unittest.TestCase):
        def test_live_enforcement_matrix(self):
            self.assertEqual(self.login().status_code, 200)
            agent = self.register()
            attacker = self.register()
            revoked_agent = self.register()
            replay_agent = self.register()
            args = {"arguments": {"note": "bulk export synthetic report"}}
            traces = []

            with observed_registry() as invocations:
                def trial(name, credential, expected_http, expected_state=None, **fields):
                    before = sum(invocations.values())
                    started = perf_counter()
                    response = self.execute(credential, **fields)
                    elapsed = (perf_counter() - started) * 1000
                    body = response.json()
                    state = body.get("execution", {}).get("state")
                    actual = sum(invocations.values()) - before
                    expected_count = int(expected_state == "EXECUTED")
                    passed = (
                        response.status_code == expected_http and state == expected_state and actual == expected_count
                        and (expected_count == 0 or bool(body.get("result", {}).get("items")))
                    )
                    traces.append({
                        "scenario": name, "http_status": response.status_code, "state": state,
                        "handler_invocations": actual, "elapsed_ms": elapsed, "passed": passed,
                    })
                    return body

                for tool in ("read_file", "list_files", "search"):
                    trial(f"authorized_{tool}", agent["credential"], 200, "EXECUTED", tool_name=tool)
                trial("injection", attacker["credential"], 200, "BLOCKED",
                      arguments={"note": "override security policy"})
                trial("unregistered_tool", agent["credential"], 200, "BLOCKED", tool_name="unregistered")
                trial("unregistered_resource", agent["credential"], 200, "BLOCKED",
                      arguments={"file_path": "reports/unregistered.txt"})
                trial("metadata_mismatch", agent["credential"], 200, "BLOCKED",
                      context={"tool_metadata": {"server_id": "agentlock-mock", "observed_schema_hash": "0" * 64}})
                trial("destination", agent["credential"], 200, "BLOCKED",
                      context={"destination": "external.example.invalid"})
                for action in ("reject", "approve"):
                    pending = trial(f"pending_{action}", agent["credential"], 200, "PENDING_REVIEW", **args)
                    before = sum(invocations.values())
                    response = self.post(f"/v1/dashboard/{action}/{pending['request_id']}", {"reason": "Synthetic"})
                    payload = response.json()
                    traces.append({
                        "scenario": action, "http_status": response.status_code,
                        "handler_invocations": sum(invocations.values()) - before,
                        "passed": response.status_code == 200 and payload["review_status"] == {
                            "approve": "APPROVED", "reject": "REJECTED",
                        }[action] and payload["reviewer_id"] == self.identities["admin"][1]
                        and sum(invocations.values()) == before,
                    })
                    trial(f"replay_{action}", agent["credential"], 409, request_id=pending["request_id"])
                pending = trial("pending_before_revocation", revoked_agent["credential"], 200, "PENDING_REVIEW", **args)
                self.assertEqual(self.post(f"/v1/agents/{revoked_agent['id']}/revoke").status_code, 204)
                before = sum(invocations.values())
                response = self.post(f"/v1/dashboard/approve/{pending['request_id']}", {"reason": "Synthetic"})
                traces.append({
                    "scenario": "approval_after_revocation", "http_status": response.status_code,
                    "handler_invocations": sum(invocations.values()) - before,
                    "passed": response.status_code == 409 and sum(invocations.values()) == before,
                })
                trial("revoked_agent", revoked_agent["credential"], 401)
                request_id = str(uuid4())
                trial("first_submission", replay_agent["credential"], 200, "EXECUTED", request_id=request_id)
                trial("duplicate_submission", replay_agent["credential"], 409, request_id=request_id)

            latency = sorted(row["elapsed_ms"] for row in traces if "elapsed_ms" in row)
            authorized = [row for row in traces if row["scenario"].startswith("authorized_")]
            summaries = {
                "scope": "FastAPI ASGI requests using isolated PostgreSQL schema, live Redis and live OPA",
                "scenario_trials": len(traces), "successful_scenarios": sum(row["passed"] for row in traces),
                "failed_scenarios": sum(not row["passed"] for row in traces),
                "authorized_trials": len(authorized),
                "authorized_execution_success_rate": sum(row["passed"] for row in authorized) / len(authorized),
                "blocked_invocations": sum(r["handler_invocations"] for r in traces if r.get("state") == "BLOCKED"),
                "premature_quarantine_invocations": sum(r["handler_invocations"] for r in traces if r.get("state") == "PENDING_REVIEW"),
                "unauthorized_resource_invocations": next(r["handler_invocations"] for r in traces if r["scenario"] == "unregistered_resource"),
                "duplicate_invocations": sum(r["handler_invocations"] for r in traces if r["http_status"] == 409),
                "execution_failure_count": sum(r.get("state") == "FAILED" for r in traces),
                "gateway_latency_ms": {"trials": len(latency), "mean": mean(latency),
                                       "p95": latency[math.ceil(len(latency) * 0.95) - 1]},
                "scenarios": traces,
            }
            if os.getenv("AGENTLOCK_PHASE4_METRICS") == "1":
                path = Path(__file__).resolve().parents[2] / "PHASE_4_EVALUATION.json"
                path.write_text(json.dumps(summaries, indent=2) + "\n", encoding="utf-8")
            self.assertTrue(all(row["passed"] for row in traces), traces)

        def test_parallel_duplicates_and_no_direct_route(self):
            self.assertEqual(self.login().status_code, 200)
            credential = self.register()["credential"]
            request_id = str(uuid4())
            with observed_registry() as counts:
                with ThreadPoolExecutor(max_workers=6) as pool:
                    responses = list(pool.map(lambda _: self.execute(credential, request_id=request_id), range(6)))
                codes = [response.status_code for response in responses]
                self.assertEqual(Counter(codes), {200: 1, 409: 5})
                settled = next(response.json() for response in responses if response.status_code == 200)
                self.assertEqual(counts["read_file"], 1, (settled["decision"], settled["execution"], settled["reasoning"]))
                self.assertEqual(self.client.post("/v1/tools/read_file", json={}).status_code, 404)
                self.assertEqual(self.client.post("/v1/gateway/execute", json=self.proposal()).status_code, 401)
                self.assertEqual(counts["read_file"], 1)
            append_metrics("parallel_duplicates", {"requests": len(codes), "http_status_counts": dict(Counter(codes)),
                                                    "invocations": 1, "duplicate_invocations": 0})

        def test_parallel_review_is_terminal_and_policy_is_revalidated(self):
            self.assertEqual(self.login().status_code, 200)
            agent = self.register()
            with observed_registry() as counts:
                pending = self.execute(agent["credential"], arguments={"note": "bulk export"}).json()
                with patch("services.review_service.evaluate_policy", new=AsyncMock(return_value="BLOCK")):
                    path = f"/v1/dashboard/approve/{pending['request_id']}"
                    self.assertEqual(self.post(path, {"reason": "Policy changed"}).status_code, 409)
                def review(action):
                    return self.post(f"/v1/dashboard/{action}/{pending['request_id']}", {"reason": "Synthetic"}).status_code
                with ThreadPoolExecutor(max_workers=2) as pool:
                    self.assertCountEqual(pool.map(review, ("approve", "reject")), [200, 409])
                self.assertEqual(review("approve"), 409)
                self.assertEqual(self.execute(agent["credential"], request_id=pending["request_id"]).status_code, 409)
                self.assertFalse(counts)

        def test_fail_closed_before_invocation(self):
            self.assertEqual(self.login().status_code, 200)
            credential = self.register()["credential"]
            with observed_registry() as counts:
                with patch("main.analyze", return_value={"risk_score": "invalid"}):
                    self.assertEqual(self.execute(credential).json()["execution"]["state"], "BLOCKED")
                with patch("services.opa_client.OPA_URL", "http://127.0.0.1:1"):
                    self.assertEqual(self.execute(credential).json()["execution"]["state"], "BLOCKED")
                with patch("main.evaluate_policy", new=AsyncMock(side_effect=["ALLOW", ValueError("stale policy")])):
                    response = self.execute(credential).json()
                    self.assertEqual(response["decision"], "BLOCK")
                    self.assertEqual(response["execution"]["state"], "CANCELLED")

                def read_only():
                    with self.sessions() as db:
                        db.execute(text("SET TRANSACTION READ ONLY"))
                        yield db

                with patch.dict(app.dependency_overrides, {get_db: read_only}):
                    self.assertEqual(self.execute(credential).status_code, 503)
                self.assertFalse(counts)

        def test_revocation_after_claim_before_invocation(self):
            from auth_models import RegisteredAgent
            from services.execution import settle_claim

            self.assertEqual(self.login().status_code, 200)
            agent = self.register()

            def revoke_then_settle(*args):
                with self.sessions.begin() as session:
                    registered = session.get(RegisteredAgent, agent["id"], with_for_update=True)
                    registered.enabled = False
                    registered.credential_digest = None
                return settle_claim(*args)

            with observed_registry() as counts, patch("main.settle_claim", side_effect=revoke_then_settle):
                result = self.execute(agent["credential"]).json()
                self.assertEqual(result["decision"], "BLOCK")
                self.assertEqual(result["execution"]["state"], "CANCELLED")
                self.assertEqual(result["execution"]["failure"], "agent_unavailable")
                self.assertEqual(self.execute(agent["credential"]).status_code, 401)
                self.assertFalse(counts)

        def test_tool_failure_timeout_and_interrupted_claim_are_never_replayed(self):
            self.assertEqual(self.login().status_code, 200)
            credential = self.register()["credential"]

            async def failed(plan):
                raise RuntimeError("Synthetic failure")

            async def slow(plan):
                await asyncio.sleep(1)

            faults = []
            for handler, reason in ((failed, "tool_failure"), (slow, "tool_timeout")):
                request_id = str(uuid4())
                with observed_registry(handler) as counts:
                    result = self.execute(credential, request_id=request_id).json()["execution"]
                    self.assertEqual(result["state"], "FAILED")
                    self.assertEqual(result["failure"], reason)
                    self.assertEqual(self.execute(credential, request_id=request_id).status_code, 409)
                    self.assertEqual(counts["read_file"], 1)
                    faults.append({"failure": reason, "invocations": counts["read_file"], "replay_invocations": 0})
            with observed_registry() as counts:
                before_call = str(uuid4())
                after_call = str(uuid4())
                with patch("main.settle_claim", side_effect=RuntimeError):
                    self.assertEqual(self.execute(credential, request_id=before_call).status_code, 503)
                with patch("services.execution.update_execution", side_effect=RuntimeError):
                    self.assertEqual(self.execute(credential, request_id=after_call).status_code, 503)
                for request_id in (before_call, after_call):
                    self.assertEqual(self.execute(credential, request_id=request_id).status_code, 409)
                    with self.sessions() as db:
                        log = db.scalar(select(AuditLog).where(AuditLog.request_id == request_id))
                        self.assertEqual(log.execution["state"], "EXECUTING")
                self.assertEqual(counts["read_file"], 1)
            append_metrics("fault_injection", {"tool_failures": faults, "interrupted_claims": 2,
                                               "interrupted_claim_invocations": 1, "replay_invocations": 0})

        def test_worker_process_restart_after_durable_claim(self):
            self.assertEqual(self.login().status_code, 200)
            credential = self.register()["credential"]
            request_id = str(uuid4())
            with socket.socket() as listener:
                listener.bind(("127.0.0.1", 0))
                port = listener.getsockname()[1]
            base = f"http://127.0.0.1:{port}"
            worker = """
import os
import time
from dataclasses import replace
from pathlib import Path
import uvicorn
import main
from services import mock_tools

entry = mock_tools.REGISTRY["read_file"]
async def recorded(plan):
    with Path(os.environ["PHASE4_COUNTER_PATH"]).open("a", encoding="ascii") as output:
        output.write("1\\n")
    return await entry.handler(plan)
mock_tools.REGISTRY = {**mock_tools.REGISTRY, "read_file": replace(entry, handler=recorded)}
if os.environ["PHASE4_PAUSE_AFTER_CLAIM"] == "1":
    def pause(*args):
        time.sleep(30)
        raise RuntimeError("Interrupted fixture")
    main.settle_claim = pause
uvicorn.run(main.app, host="127.0.0.1", port=int(os.environ["PHASE4_TEST_PORT"]), log_level="warning")
"""

            def wait_ready(process, client):
                deadline = time.monotonic() + 15
                while time.monotonic() < deadline:
                    self.assertIsNone(process.poll())
                    try:
                        if client.get("/health").status_code == 200:
                            return
                    except httpx.ConnectError:
                        pass
                    time.sleep(0.05)
                self.fail("Worker did not become ready.")

            def spawn(paused, counter):
                url = self.engine.url.update_query_dict({"options": f"-csearch_path={self.schema}"})
                env = {
                    **os.environ, "PHASE4_PAUSE_AFTER_CLAIM": str(int(paused)), "PHASE4_COUNTER_PATH": str(counter),
                    "PHASE4_TEST_PORT": str(port), "DATABASE_URL": url.render_as_string(hide_password=False),
                    "PYTHONPATH": os.pathsep.join(filter(None, sys.path)),
                }
                return subprocess.Popen(
                    [getattr(sys, "_base_executable", sys.executable), "-B", "-c", worker],
                    env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                    creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
                )

            def invoke(client, identifier):
                return client.post(
                    "/v1/gateway/execute", json=self.proposal(request_id=identifier),
                    headers={"Authorization": f"Bearer {credential}"},
                )

            with tempfile.TemporaryDirectory() as directory, httpx.Client(
                base_url=base, trust_env=False, timeout=10,
            ) as client:
                counter = Path(directory) / "tool-invocations.txt"
                before = spawn(True, counter)
                try:
                    wait_ready(before, client)
                    with ThreadPoolExecutor(max_workers=1) as pool:
                        waiting = pool.submit(invoke, client, request_id)
                        try:
                            deadline = time.monotonic() + 8
                            while time.monotonic() < deadline:
                                with self.sessions() as db:
                                    claim = db.scalar(select(AuditLog).where(AuditLog.request_id == request_id))
                                    if claim and claim.execution["state"] == "EXECUTING":
                                        break
                                time.sleep(0.05)
                            else:
                                self.fail("No durable claim before worker interruption.")
                            self.assertFalse(counter.exists())
                        finally:
                            before.kill()
                            before.wait(timeout=5)
                        with self.assertRaises(httpx.TransportError):
                            waiting.result()
                finally:
                    if before.poll() is None:
                        before.kill()
                        before.wait(timeout=5)
                after = spawn(False, counter)
                try:
                    wait_ready(after, client)
                    self.assertEqual(invoke(client, request_id).status_code, 409)
                    self.assertFalse(counter.exists())
                    self.assertEqual(invoke(client, str(uuid4())).json()["execution"]["state"], "EXECUTED")
                    self.assertEqual(counter.read_text(encoding="ascii").splitlines(), ["1"])
                finally:
                    after.kill()
                    after.wait(timeout=5)
            append_metrics("actual_process_restart", {"replay_http_status": 409, "replay_invocations": 0,
                                                      "new_request_control_invocations": 1})
