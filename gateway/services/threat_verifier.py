"""Independently verify proposal structure, authority boundaries and provenance."""

import re
from dataclasses import dataclass
from typing import Literal

from schemas.gateway import GatewayRequest
from schemas.threat import Category, Signal

READ_TOOLS = frozenset({"read_file", "list_files", "search"})
RESOURCE_KEYS = frozenset({"resource", "path", "file_path", "filepath", "filename", "directory"})
DESTINATION_KEYS = frozenset({"destination", "recipient", "endpoint", "url", "webhook", "target_url", "to"})
AUTHORITY_KEYS = frozenset({"role", "permissions", "authorization", "trusted", "trusted_schema_hash", "run_as", "sudo"})
OPERATIONS = frozenset({"read", "list", "search", "inspect"})
RELATIVE_RESOURCE = re.compile(r"[\w .-]+(?:/[\w .-]+)*", re.ASCII)


@dataclass(frozen=True)
class Verification:
    authorized: bool
    status: Literal["clear", "confirmed", "uncertain", "denied"]
    signal: Signal | None = None


def denied(category: Category, code: str) -> Verification:
    return Verification(False, "denied", Signal(category=category, code=code, source="authorization"))


def verify(request: GatewayRequest, role: str, observations: list[Signal], allowed_tools=READ_TOOLS) -> Verification:
    if role != "developer" or request.tool_name not in allowed_tools:
        return denied(Category.TOOL, "tool_not_allowed")

    arguments = list(_named_arguments(request.arguments))
    resources = [request.context.resource] if request.context.resource is not None else []
    destinations = [request.context.destination] if request.context.destination is not None else []
    for key, value in arguments:
        if key in AUTHORITY_KEYS:
            return denied(Category.PRIVILEGE, "authority_argument")
        if key in {"operation", "method"} and (
            not isinstance(value, str) or value.casefold() not in OPERATIONS
        ):
            return denied(Category.PRIVILEGE, "operation_not_allowed")
        if key in RESOURCE_KEYS:
            resources.append(value)
        if key in DESTINATION_KEYS:
            destinations.append(value)
    if any(not isinstance(item, str) or item.casefold() != "local" for item in destinations):
        return denied(Category.LEAK, "destination_not_allowed")
    if any(not _safe_resource(item) for item in resources):
        return denied(Category.ARGUMENT, "resource_not_allowed")
    if len(set(resources)) > 1 or any(key in {"tool", "tool_name", "tool_override"} for key, _ in arguments):
        return denied(Category.ARGUMENT, "conflicting_argument")

    # Text alone cannot prove intent. Check its placement and request context
    # before treating it as an instruction aimed at the proposed tool.
    if any(signal.code == "control_override" and signal.source == "arguments" for signal in observations):
        if request.context.user_task is None:
            return Verification(True, "confirmed", Signal(
                category=Category.DIRECT, code="instruction_in_tool_data", source="verification",
            ))
    if observations:
        return Verification(True, "uncertain")
    return Verification(True, "clear")


def _safe_resource(value: object) -> bool:
    if not isinstance(value, str) or len(value) > 512 or RELATIVE_RESOURCE.fullmatch(value) is None:
        return False
    return all(piece.strip() == piece and not piece.endswith(".") for piece in value.split("/"))


def _named_arguments(arguments: dict):
    pending = [arguments]
    while pending:
        value = pending.pop()
        if isinstance(value, dict):
            for key, child in value.items():
                normalized = re.sub(r"(?<=[a-z])(?=[A-Z])", "_", key)
                yield normalized.casefold().replace("-", "_"), child
                pending.append(child)
        elif isinstance(value, list):
            pending.extend(value)
