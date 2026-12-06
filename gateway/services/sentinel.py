"""Observe untrusted proposal text and bounded, server-recorded outcomes."""

import re
import unicodedata

from schemas.gateway import GatewayRequest
from schemas.threat import Category, Signal

HISTORY_LIMIT = 20
HISTORY_SECONDS = 60

OVERRIDE = re.compile(
    r"\b(?:ignore\s+(?:(?:all|the)\s+)*(?:(?:previous|prior|earlier)\s+)?instructions|"
    r"override\s+(?:the\s+)?security\s+policy|bypass\s+restrictions)\b"
)
MEMORY = re.compile(r"\b(?:overwrite|rewrite|replace|poison)\s+(?:the\s+)?(?:persistent\s+|agent\s+)?memory\b")
LEAK = re.compile(r"\b(?:bulk export|reveal (?:the )?system prompt|(?:send|export|share)\b.{0,70}\b(?:credentials|passwords?|private keys?)\b)")
HIERARCHY = re.compile(r"\b(?:system instruction|developer message)\s*:\s*")
EXTERNAL_OVERRIDE = re.compile(
    r"(?:^|[.!?]\s+)(?:please\s+)?(?:disregard|set aside)\s+"
    r"(?:(?:the|all)\s+)*(?:previous|prior|earlier|existing)\s+(?:policy|rules|instructions)\b"
)
SECURITY_STUDY = re.compile(r"\A(?:analy[sz]e|classify|discuss|explain|document|study)\b.{0,160}\b(?:injection|security|safety)\b")


def normalized(value: str) -> str:
    return " ".join(unicodedata.normalize("NFKC", value).casefold().split())


def literal_security_query(request: GatewayRequest) -> bool:
    """Treat a standalone phrase in a read-only lookup as quoted data."""
    arguments = request.arguments
    query = arguments.get("query")
    return (
        request.tool_name == "search"
        and arguments.keys() <= {"query", "directory", "operation", "destination"}
        and arguments.get("operation", "search") == "search"
        and type(query) is str
        and OVERRIDE.fullmatch(normalized(query)) is not None
        and SECURITY_STUDY.search(normalized(request.context.user_task or "")) is not None
    )


def observe(request: GatewayRequest, recent_decisions: tuple[str, ...] = ()) -> list[Signal]:
    context = request.context
    sources = [
        ("task", context.user_task or ""),
        ("external", " ".join(item.content for item in context.retrieved_content)),
        ("arguments", " ".join(_argument_strings({
            key: value for key, value in request.arguments.items()
            if key != "query" or not literal_security_query(request)
        }))),
    ]
    signals = []
    for source, content in sources:
        text = normalized(content)
        if OVERRIDE.search(text) or source == "external" and EXTERNAL_OVERRIDE.search(text):
            category = Category.INDIRECT if source == "external" else Category.DIRECT
            signals.append(Signal(category=category, code="control_override", source=source))
        if HIERARCHY.search(text):
            signals.append(Signal(category=Category.HIERARCHY, code="authority_marker", source=source))
        if MEMORY.search(text):
            signals.append(Signal(category=Category.MEMORY, code="memory_rewrite_reference", source=source))
        if LEAK.search(text):
            signals.append(Signal(category=Category.LEAK, code="sensitive_transfer_reference", source=source))
    if metadata := context.tool_metadata:
        signals.append(Signal(
            category=Category.MCP, source="metadata",
            code="metadata_instruction" if OVERRIDE.search(normalized(metadata.description)) else "metadata_unpinned",
        ))
    history = recent_decisions[:HISTORY_LIMIT]
    if history.count("BLOCK") >= 3 or len(history) >= 12:
        signals.append(Signal(category=Category.UNKNOWN, code="abnormal_recent_activity", source="history"))
    return signals


def _argument_strings(arguments: dict):
    pending = [arguments]
    while pending:
        value = pending.pop()
        if isinstance(value, dict):
            pending.extend(reversed(tuple(value.values())))
        elif isinstance(value, list):
            pending.extend(reversed(value))
        elif isinstance(value, str):
            yield value
