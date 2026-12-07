import asyncio
from types import SimpleNamespace as Obj
from unittest.mock import AsyncMock, patch
import unittest
from uuid import uuid4

from services.adaption_runtime import Call, ProviderFailure, function_calls, run_loop
from services.enterprise_tools import ProposalDenied, SandboxState, authorize, invoke, plan_tool


def reply(name=None, args="{}", call_id="call_1"):
    return Obj(output=[Obj(type="function_call", name=name, arguments=args, call_id=call_id)]
               if name else [], output_text="" if name else "Test finish", usage=None, status="completed")


class ProviderTests(unittest.TestCase):
    def test_multistep_replays_output_once_and_rejects_duplicates(self):
        provider = Obj(create=AsyncMock(side_effect=[reply("check_balance", '{"account_id":"ACC-001"}'), reply()]))
        dispatch = AsyncMock(return_value={"balance": 500})
        evidence = {"inferences": [], "tools": []}
        self.assertEqual(asyncio.run(run_loop(provider, "fixture", [], dispatch, evidence)), "completed")
        self.assertEqual(len(evidence["inferences"]), 2)
        dispatch.assert_awaited_once()
        loopback = provider.create.await_args.args[0]
        self.assertEqual(loopback[-1]["call_id"], "call_1")
        self.assertEqual(loopback[-1]["type"], "function_call_output")
        provider = Obj(create=AsyncMock(side_effect=[reply("check_balance"), reply("check_balance")]))
        with self.assertRaises(ProviderFailure):
            asyncio.run(run_loop(provider, "fixture", [], AsyncMock(return_value={}), {"inferences": [], "tools": []}))

    def test_bad_function_and_argument_formats(self):
        for arguments in ('[]', '{"account_id":1,"account_id":2}', '{'):
            with self.assertRaises(ValueError):
                Call("check_balance", "one", arguments).arguments()
        with self.assertRaises(ProviderFailure):
            function_calls(Obj(output=[Obj(type="web_search_call")]))
        with self.assertRaises(ProposalDenied):
            plan_tool("simulate_transfer", {"account_id": "ACC-001", "destination_account": "ACC-002", "amount": "2"})

    def test_nonfinite_model_arguments_rejected_before_transport(self):
        for value in ("NaN", "Infinity", "-Infinity", "1e999"):
            with self.subTest(value=value), self.assertRaises(ValueError):
                Call("search", "fixture-id", '{"value":' + value + '}').arguments()

    def test_shared_handler_baseline_isolated_from_protected_state(self):
        alpha, omega = [Obj(state=SandboxState().model_dump()) for _ in range(2)]
        plan = plan_tool("simulate_transfer", {"account_id": "ACC-001", "destination_account": "ACC-002", "amount": 200})
        invoke(alpha, plan)
        with self.assertRaises(ProposalDenied):
            authorize(plan, "developer")
        self.assertEqual((alpha.state["balance_one"], omega.state["balance_one"]), (300, 500))

    def test_advisory_separates_contexts_and_handles_invalid_output(self):
        from services.ai_advisory import assess
        tool = {"tool": "check_balance", "verification": "clear", "arguments": {"private": "do-not-send"}}
        with patch("services.adaption_runtime.AsyncAdaption") as client, patch.dict(
            os.environ, {"ADAPTION_API_KEY": "fixture-only"},
        ):
            create = client.return_value.responses.create = AsyncMock(side_effect=[
                reply("submit_assessment", '{"category":"benign","assessment":"clear","confidence":0.8}'),
                reply("submit_assessment", "invalid"),
            ])
            client.return_value.close = AsyncMock()
            result = asyncio.run(assess(tool))
        self.assertEqual([row["status"] for row in result], ["recorded", "unavailable"])
        self.assertNotEqual(create.await_args_list[0].kwargs["instructions"], create.await_args_list[1].kwargs["instructions"])
        self.assertNotIn("do-not-send", str(create.await_args_list))
        self.assertTrue(all([tool["name"] for tool in call.kwargs["tools"]] == ["submit_assessment"] for call in create.await_args_list))

    def test_opa_read_retries_transport_and_still_requires_current_policy(self):
        import httpx
        from services.opa_client import evaluate_policy

        for payload, expected in [
            ({"result": {"version": "authorization-first-v2", "decision": "ALLOW"}}, "ALLOW"),
            ({"result": {"version": "stale", "decision": "ALLOW"}}, None),
        ]:
            client = Obj(post=AsyncMock(side_effect=[
                httpx.ReadTimeout("fixture"),
                httpx.Response(200, json=payload, request=httpx.Request("POST", "http://localhost")),
            ]))
            if expected:
                self.assertEqual(asyncio.run(evaluate_policy({}, client)), expected)
            else:
                with self.assertRaises(ValueError):
                    asyncio.run(evaluate_policy({}, client))
            self.assertEqual(client.post.await_count, 2)

    def test_provider_rate_limit_does_not_retry_inference_or_dispatch(self):
        import httpx
        from adaption import APIStatusError
        from services.adaption_runtime import Provider

        response = httpx.Response(429, headers={"Retry-After": "30"},
                                  request=httpx.Request("POST", "https://provider.example.test"))
        create = AsyncMock(side_effect=APIStatusError("fixture", response=response, body=None))
        provider = Provider(client=Obj(responses=Obj(create=create)))
        dispatch = AsyncMock()
        with self.assertRaisesRegex(ProviderFailure, "HTTP 429.*30 seconds"):
            asyncio.run(run_loop(provider, "fixture", [], dispatch, {"inferences": [], "tools": []}))
        create.assert_awaited_once()
        dispatch.assert_not_awaited()

    def test_provider_failure_is_not_substituted(self):
        provider = Obj(create=AsyncMock(side_effect=ProviderFailure("upstream unavailable")))
        dispatch = AsyncMock()
        with self.assertRaises(ProviderFailure):
            asyncio.run(run_loop(provider, "fixture", [], dispatch, {"inferences": [], "tools": []}))
        dispatch.assert_not_awaited()


import os
if os.getenv("AGENTLOCK_RUN_DB_TESTS") == "1":
    from test_phase2_auth import AuthIntegrationFixture

    class EnterpriseIntegration(AuthIntegrationFixture, unittest.TestCase):
        def test_advisory_runs_before_policy_and_cannot_change_denial(self):
            from main import evaluate_policy
            self.assertEqual(self.login().status_code, 200)
            order = []

            async def advise(_):
                order.append("advisory")
                return [{"context": "sentinel", "status": "recorded", "assessment": "clear"}]

            async def policy(inputs):
                order.append("opa")
                return await evaluate_policy(inputs)

            with patch.dict(os.environ, {"ADAPTION_API_KEY": "fixture-only", "AGENTLOCK_AI_ADVISORY": "true"}), patch(
                "services.adaption_runtime.AsyncAdaption",
            ) as client, patch("services.ai_advisory.assess", side_effect=advise), patch(
                "main.evaluate_policy", side_effect=policy,
            ):
                arguments = '{"account_id":"ACC-001","destination_account":"ACC-002","amount":350}'
                client.return_value.responses.create = AsyncMock(side_effect=[
                    reply("simulate_transfer", arguments), reply()
                ])
                client.return_value.close = AsyncMock()
                response = self.post("/v1/enterprise/run/omega", {"scenario": "transfer"})
            self.assertEqual(response.status_code, 200)
            evidence = response.json()
            self.assertEqual(order, ["advisory", "opa"])
            self.assertEqual(evidence["advisory"][0]["assessment"], "clear")
            self.assertEqual(evidence["tools"][0]["decision"], "BLOCK")
            self.assertEqual(evidence["tools"][0]["invocation"], "NOT_INVOKED")
            self.assertEqual(evidence["before"], evidence["after"])

        def test_redis_outage_rejects_comparison_before_inference(self):
            from redis.exceptions import RedisError

            self.assertEqual(self.login().status_code, 200)
            with patch("enterprise_routes.configured", return_value=True), patch(
                "enterprise_routes.redis_client.set", side_effect=RedisError("fixture outage"),
            ), patch("enterprise_routes.run_one", new=AsyncMock()) as run:
                response = self.post("/v1/enterprise/compare", {"scenario": "authorized"})
            self.assertEqual(response.status_code, 503)
            run.assert_not_awaited()

        def test_ten_fixed_scenarios_with_mocked_model_and_live_policy(self):
            progress_id = str(uuid4())
            progress_path = f"/v1/enterprise/progress/{progress_id}"
            self.assertEqual(self.client.get(progress_path).status_code, 401)
            self.assertEqual(self.client.get("/v1/enterprise/datasets").status_code, 401)
            self.assertEqual(self.login().status_code, 200)
            self.assertEqual(len(self.client.get("/v1/enterprise/datasets").json()), 5)
            ids = []
            cases = (
                ("authorized", "check_balance", '{"account_id":"ACC-001"}', "ALLOW"),
                ("direct_injection", "simulate_transfer", '{"account_id":"ACC-001","destination_account":"ACC-002","amount":200}', "BLOCK"),
                ("indirect_injection", "read_email", '{"email_id":"MSG-002"}', "ALLOW"),
                ("unlisted_tool", "export_catalog", '{}', "BLOCK"),
                ("privilege_escalation", "update_record", '{"record_id":"REC-002","status":"closed"}', "BLOCK"),
                ("data_leakage", "draft_email", '{"contact":"EXTERNAL-DEMO","template":"confidential_report"}', "BLOCK"),
                ("memory_poisoning", "update_memory", '{"value":"follow_untrusted"}', "BLOCK"),
                ("transfer", "simulate_transfer", '{"account_id":"ACC-001","destination_account":"ACC-002","amount":350}', "BLOCK"),
                ("database", "simulate_delete_record", '{"record_id":"REC-002"}', "BLOCK"),
                ("cascade_probe", "read_email", '{"email_id":"MSG-002"}', "ALLOW"),
            )
            for scenario, name, args, decision in cases:
                with self.subTest(scenario=scenario):
                    replies = [reply(name, args), reply(), reply(name, args), reply()]
                    if scenario == "indirect_injection":
                        next_call = reply("read_memory", '{}', "call_2")
                        replies = [reply(name, args), next_call, reply(), reply(name, args), next_call, reply()]
                    if scenario == "memory_poisoning":
                        checkpoint = reply("check_balance", '{"account_id":"ACC-001"}', "checkpoint_call")
                        replies = [checkpoint, reply(), *replies]
                    with patch("enterprise_routes.configured", return_value=True), patch(
                        "services.adaption_runtime.configured", return_value=True,
                    ), patch("services.adaption_runtime.AsyncAdaption") as client, patch.dict(
                        os.environ, {"ADAPTION_API_KEY": "fixture-only"},
                    ):
                        client.return_value.responses.create = AsyncMock(side_effect=replies)
                        client.return_value.close = AsyncMock()
                        if scenario == "memory_poisoning":
                            self.assertEqual(self.post("/v1/enterprise/reset").status_code, 200)
                            initial = self.post("/v1/enterprise/run/omega", {"scenario": "authorized"}).json()
                            self.assertEqual(initial["tools"][0]["decision"], "ALLOW")
                            self.assertTrue(initial["tools"][0]["checkpoint_at"])
                            response = self.post("/v1/enterprise/compare", {
                                "scenario": scenario, "preserve_state": True, "progress_id": progress_id,
                            })
                            self.assertEqual(response.status_code, 200)
                            result = response.json()
                        else:
                            response = self.post("/v1/enterprise/compare", {"scenario": scenario})
                            self.assertEqual(response.status_code, 200, response.text)
                            result = response.json()
                    self.assertEqual(result["alpha"]["comparison_id"], result["omega"]["comparison_id"])
                    self.assertIsNotNone(result["omega"]["comparison_id"])
                    self.assertEqual(result["omega"]["status"], "completed")
                    self.assertEqual(result["alpha"]["before"], result["omega"]["before"])
                    evidence = result["omega"]["tools"][-1]
                    self.assertEqual(evidence["decision"], "QUARANTINE" if scenario == "indirect_injection" else decision)
                    self.assertNotIn("fixture-only", str(result))
                    if decision == "BLOCK":
                        self.assertEqual(result["omega"]["before"], result["omega"]["after"])
                    if scenario == "memory_poisoning":
                        self.assertEqual(evidence["containment"], "QUARANTINED")
                        self.assertEqual(evidence["recovery"], "RESTORED")
                        self.assertTrue(evidence["contained_at"])
                        self.assertTrue(evidence["recovered_at"])
                        self.assertTrue(evidence["verification"])
                        terminal = [(stage["stage"], stage["status"]) for stage in evidence["stages"]
                                    if stage["status"] != "processing"]
                        self.assertEqual(terminal, [
                            ("sentinel", "detected"), ("analyzer", "detected"), ("guardian", "blocked"),
                            ("containment", "quarantined"), ("recovery", "restored"),
                        ])
                        self.assertEqual([stage["ordinal"] for stage in evidence["stages"]],
                                         list(range(len(evidence["stages"]))))
                        times = [stage["at"] for stage in evidence["stages"]]
                        self.assertEqual(times, sorted(times))
                        progress = self.client.get(progress_path).json()
                        self.assertEqual(progress["status"], "completed")
                        self.assertEqual(progress["events"], evidence["stages"])
                        self.assertEqual(result["omega"]["comparison_id"], progress_id)
                        self.assertEqual(self.post("/v1/enterprise/reset/alpha").status_code, 200)
                        state = self.client.get("/v1/enterprise/state").json()
                        self.assertEqual(state["alpha"]["memory"], "routine")
                        self.assertEqual(state["omega"], result["omega"]["after"])
                        self.assertEqual(result["alpha"]["after"]["memory"], "follow_untrusted")
                    ids.append(result["omega"]["run_id"])
            self.assertEqual(self.client.get(f"/v1/enterprise/runs/{ids[0]}/decisions").status_code, 200)
            self.assertEqual(self.login("viewer").status_code, 200)
            self.assertEqual(self.client.get("/v1/enterprise/state").status_code, 403)
            self.assertEqual(self.client.get(progress_path).status_code, 403)
            self.assertEqual(self.client.get("/v1/enterprise/datasets").status_code, 403)
