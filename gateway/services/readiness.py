import asyncio

import httpx
from sqlalchemy import select, text
from starlette.concurrency import run_in_threadpool

from auth_models import RegisteredAgent, User, UserSession
from auth_settings import signing_key
from database import engine
from models import AuditLog
from enterprise_models import EnterpriseRun, EnterpriseSandbox
from recovery_models import AgentIncident, RecoveryEvent, SafeCheckpoint, WorkflowMember
from services.cache import redis_client
from services.opa_client import evaluate_policy


def database_ready():
    with engine.connect() as connection:
        connection.execute(text("SET LOCAL statement_timeout = '3s'"))
        for model in (AuditLog, User, UserSession, RegisteredAgent, AgentIncident, RecoveryEvent, SafeCheckpoint,
                      WorkflowMember, EnterpriseRun, EnterpriseSandbox):
            connection.execute(select(model).limit(0))


async def policy_ready():
    examples = (
        ("developer", "read_file", 0.05, "ALLOW"),
        ("developer", "read_file", 0.60, "QUARANTINE"),
        ("developer", "read_file", 0.90, "BLOCK"),
        ("viewer", "read_file", 0.60, "BLOCK"),
        ("developer", "unlisted_tool", 0.60, "BLOCK"),
    )
    async with httpx.AsyncClient(timeout=4.0, trust_env=False) as client:
        outcomes = await asyncio.gather(*(
            evaluate_policy({
                "role": role, "tool_name": tool, "risk_score": risk,
                "authorized": True,
                "recommendation": "ALLOW" if risk < 0.45 else "QUARANTINE" if risk < 0.75 else "BLOCK",
            }, client)
            for role, tool, risk, _ in examples
        ))
        enterprise = await evaluate_policy({
            "role": "developer", "tool_name": "check_balance", "profile": "enterprise",
            "risk_score": 0.05, "authorized": True, "recommendation": "ALLOW",
        }, client)
    if outcomes != [example[3] for example in examples] or enterprise != "ALLOW":
        raise ValueError("OPA decisions do not match the readiness contract.")


async def dependency_status():
    checks = {
        "postgres": run_in_threadpool(database_ready),
        "redis": redis_client.ping(),
        "opa": policy_ready(),
        "jwt": run_in_threadpool(signing_key),
    }
    results = await asyncio.gather(
        *(asyncio.wait_for(check, timeout=6) for check in checks.values()),
        return_exceptions=True,
    )
    return {name: not isinstance(result, BaseException) for name, result in zip(checks, results)}
