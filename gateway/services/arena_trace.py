"""Optional, request-scoped evidence for the enterprise arena."""
from contextlib import contextmanager
from contextvars import ContextVar
from datetime import datetime, timezone
from time import perf_counter

_sink = ContextVar("arena_trace", default=None)


@contextmanager
def capture(sink):
    token = _sink.set(sink)
    try:
        yield
    finally:
        _sink.reset(token)


def record(stage, status, action, *, started=None, output=None, evidence=()):
    sink = _sink.get()
    if sink is not None:
        sink({
            "stage": stage,
            "status": status,
            "action": action,
            "output": output,
            "evidence": list(evidence),
            "at": datetime.now(timezone.utc).isoformat(),
            "duration_ms": round((perf_counter() - started) * 1000, 3) if started is not None else None,
        })
