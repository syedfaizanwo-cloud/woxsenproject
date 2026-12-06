"""Private, fixed fixtures and server-owned mock tool contracts."""

import hashlib
import json
from dataclasses import dataclass
from types import MappingProxyType
from typing import Awaitable, Callable, Literal

from pydantic import Field, ValidationError

from schemas.execution import MockPlan, MockResult
from schemas.gateway import GatewayRequest
from schemas.threat import StrictModel

FILES = MappingProxyType({
    "reports/quarterly.txt": "Synthetic quarterly report.",
    "reports/inventory.txt": "Synthetic inventory report.",
})
DIRECTORY = "reports"
TIMEOUT_SECONDS = 0.25


class CommonArguments(StrictModel):
    note: str | None = Field(default=None, max_length=4096)
    destination: Literal["local"] = "local"


class ReadArguments(CommonArguments):
    file_path: Literal["reports/quarterly.txt", "reports/inventory.txt"] | None = None
    operation: Literal["read"] = "read"


class ListArguments(CommonArguments):
    directory: Literal["reports"] | None = None
    operation: Literal["list"] = "list"


class SearchArguments(CommonArguments):
    directory: Literal["reports"] | None = None
    query: Literal["quarterly", "inventory"] = "quarterly"
    operation: Literal["search"] = "search"


async def _read(plan: MockPlan) -> MockResult:
    return MockResult(resource=plan.resource, items=[FILES[plan.resource]])


async def _list(plan: MockPlan) -> MockResult:
    return MockResult(resource=plan.resource, items=list(FILES))


async def _search(plan: MockPlan) -> MockResult:
    return MockResult(resource=plan.resource, items=[name for name in FILES if plan.query in name])


@dataclass(frozen=True)
class ToolDefinition:
    name: str
    description: str
    arguments: type[CommonArguments]
    operation: str
    version: str
    resources: frozenset[str]
    handler: Callable[[MockPlan], Awaitable[MockResult]]

    @property
    def fingerprint(self) -> str:
        data = {
            "name": self.name, "description": self.description,
            "schema": self.arguments.model_json_schema(), "operation": self.operation,
            "version": self.version, "resources": sorted(self.resources),
        }
        return hashlib.sha256(json.dumps(data, sort_keys=True).encode()).hexdigest()


REGISTRY = MappingProxyType({
    entry.name: entry for entry in (
        ToolDefinition("read_file", "Read a synthetic report.", ReadArguments, "read", "1", frozenset(FILES), _read),
        ToolDefinition("list_files", "List synthetic reports.", ListArguments, "list", "1", frozenset({DIRECTORY}), _list),
        ToolDefinition("search", "Find synthetic reports.", SearchArguments, "search", "1", frozenset({DIRECTORY}), _search),
    )
})


class ProposalDenied(ValueError):
    def __init__(self, code: str):
        self.code = code
        super().__init__(code)


def plan_proposal(request: GatewayRequest, role: str) -> MockPlan:
    entry = REGISTRY.get(request.tool_name)
    if entry is None or role != "developer":
        raise ProposalDenied("mock_tool_not_allowed")
    metadata = request.context.tool_metadata
    if metadata and (
        metadata.server_id != "agentlock-mock"
        or metadata.observed_schema_hash != entry.fingerprint
        or (metadata.description and metadata.description != entry.description)
    ):
        raise ProposalDenied("mock_metadata_mismatch")
    try:
        args = entry.arguments.model_validate(request.arguments)
    except ValidationError:
        raise ProposalDenied("mock_arguments_invalid") from None
    arg_resource = args.file_path if isinstance(args, ReadArguments) else args.directory
    if request.context.resource and arg_resource and request.context.resource != arg_resource:
        raise ProposalDenied("mock_resource_conflict")
    if request.context.destination not in (None, "local"):
        raise ProposalDenied("mock_destination_not_allowed")
    default_resource = "reports/quarterly.txt" if isinstance(args, ReadArguments) else DIRECTORY
    resource = request.context.resource or arg_resource or default_resource
    if resource not in entry.resources:
        raise ProposalDenied("mock_resource_not_allowed")
    return MockPlan(
        tool=entry.name, resource=resource, query=args.query if isinstance(args, SearchArguments) else None,
        fingerprint=entry.fingerprint,
    )


def validate_plan(plan: MockPlan, role: str) -> ToolDefinition:
    entry = REGISTRY.get(plan.tool)
    if (
        role != "developer" or entry is None or plan.resource not in entry.resources
        or entry.fingerprint != plan.fingerprint or (plan.tool == "search") != (plan.query is not None)
    ):
        raise ProposalDenied("mock_plan_not_allowed")
    return entry
