from time import perf_counter

from schemas.gateway import GatewayRequest
from schemas.threat import Category, ThreatAnalysis
from services.arena_trace import record
from services.sentinel import observe
from services.threat_verifier import READ_TOOLS, verify

EXPLANATIONS = {
    "clear": "No observed signal required escalation under the local proposal policy.",
    "confirmed": "A control instruction was found in tool arguments without an original task.",
    "denied": "The proposal failed a deterministic authorization or argument restriction.",
    "uncertain": "Context or activity raised a concern that requires human review.",
    "error": "Threat analysis was unavailable or invalid. The proposal was blocked.",
}


def analyze(request: GatewayRequest, role: str, history: tuple[str, ...] = (), *, allowed_tools=READ_TOOLS) -> ThreatAnalysis:
    started = perf_counter()
    record("sentinel", "processing", "Scanning the proposed operation and its context.")
    try:
        signals = observe(request, history)
    except Exception:
        record("sentinel", "failed", "The context scan did not complete.", started=started)
        raise
    record("sentinel", "detected" if signals else "completed", "Scanned the request and recent activity.",
           started=started, output=f"{len(signals)} observation(s) forwarded to Analyzer.",
           evidence=(f"{signal.source}:{signal.code}" for signal in signals[:16]))
    verification_started = perf_counter()
    record("analyzer", "processing", "Checking the proposal against the authorization context.")
    verdict = verify(request, role, signals, allowed_tools)
    record("analyzer", "processing", "Independent checks returned a verdict.",
           output=verdict.status, started=verification_started,
           evidence=(f"{verdict.signal.source}:{verdict.signal.code}",) if verdict.signal else ())
    if verdict.signal is not None:
        signals.insert(0, verdict.signal)
    signals = signals[:16]
    action, risk, confidence, severity = {
        "clear": ("ALLOW", 0.05, 0.65, "low"),
        "uncertain": ("QUARANTINE", 0.60, 0.50, "medium"),
        "confirmed": ("BLOCK", 0.90, 0.85, "high"),
        "denied": ("BLOCK", 0.95, 0.99, "high"),
    }[verdict.status]
    return ThreatAnalysis(
        threat_category=signals[0].category if signals else Category.BENIGN,
        risk_score=risk, confidence=confidence, severity=severity, signals=signals,
        supporting_evidence=[f"{signal.source}:{signal.code}" for signal in signals],
        recommended_action=action, verification_status=verdict.status,
        explanation=EXPLANATIONS[verdict.status], analyzer_version="sentinel-1",
        processing_ms=(perf_counter() - started) * 1000, authorized=verdict.authorized,
    )


def failed_analysis() -> ThreatAnalysis:
    return ThreatAnalysis(
        threat_category=Category.UNKNOWN, risk_score=1, confidence=0, severity="high",
        signals=[], supporting_evidence=[], recommended_action="BLOCK", verification_status="error",
        explanation=EXPLANATIONS["error"], analyzer_version="sentinel-1",
        processing_ms=0, authorized=False,
    )
