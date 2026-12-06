from time import perf_counter
from datetime import datetime, timedelta, timezone

from fastapi import BackgroundTasks, FastAPI, Depends, HTTPException, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool

from sqlalchemy.orm import Session
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from database import get_db
from models import AuditLog
from auth_models import RegisteredAgent, User
from auth_routes import agent_router, auth_router
from auth_settings import ALLOWED_ORIGINS
from services.auth import current_agent, require_browser_origin, require_roles

from schemas.gateway import GatewayRequest, GatewayResponse
from schemas.review import ReviewRequest
from schemas.threat import Category, Signal, ThreatAnalysis

from services.opa_client import ENTERPRISE_POLICY_VERSION, POLICY_VERSION, evaluate_policy
from services.audit_logger import redact_arguments, save_audit_log
from services.sentinel import HISTORY_LIMIT, HISTORY_SECONDS
from services import ai_advisory
from services.arena_trace import record as arena_record
from services.threat_analysis import analyze, failed_analysis
from services.execution import initial_execution, settle_claim
from services.mock_tools import REGISTRY, ProposalDenied, plan_proposal

from services.quarantine import get_quarantined_requests
from services.readiness import dependency_status

from services.review_service import review_request
from services.recovery import auto_recover, contain
from recovery_routes import router as recovery_router
from dashboard_routes import router as dashboard_router
from enterprise_routes import router as enterprise_router
from services import enterprise_tools


# ==========================================
# APPLICATION CONFIGURATION
# ==========================================

app = FastAPI(
    title="AgentLock Security Gateway",
    description="Zero-Trust Runtime Security for AI Agents",
    version="2.0.0",
)

@app.middleware("http")
async def disable_api_caching(request: Request, call_next):
    response = await call_next(request)
    if request.url.path.startswith("/v1/"):
        response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, error: RequestValidationError):
    # Pydantic's default response can include submitted passwords and payloads.
    return JSONResponse(status_code=422, content={"detail": "Invalid request fields."})


@app.exception_handler(SQLAlchemyError)
async def database_error(request: Request, error: SQLAlchemyError):
    return JSONResponse(
        status_code=503, content={"detail": "Database temporarily unavailable."},
        headers={"Cache-Control": "no-store"},
    )


app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Authorization", "X-AgentLock-Request"],
)
app.include_router(auth_router)
app.include_router(agent_router)
app.include_router(recovery_router)
app.include_router(dashboard_router)
app.include_router(enterprise_router)


# ==========================================
# HOME AND HEALTH APIs
# ==========================================

@app.get("/")
def home():
    return {
        "project": "AgentLock",
        "status": "running",
        "message": "Zero-Trust AI Security Gateway",
    }


@app.get("/health")
def health():
    return {"status": "healthy"}


@app.get("/ready")
async def readiness():
    checks = await dependency_status()
    ready = all(checks.values())
    return JSONResponse(
        status_code=200 if ready else 503,
        content={"status": "ready" if ready else "unavailable", "checks": checks},
        headers={"Cache-Control": "no-store"},
    )



# ==========================================
# DASHBOARD AUDIT LOGS API
# ==========================================

@app.get("/v1/dashboard/logs")
def get_dashboard_logs(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    user: User = Depends(require_roles("admin", "developer", "viewer")),
):
    try:
        total = db.query(AuditLog).count()

        logs = (
            db.query(AuditLog)
            .order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
            .offset(offset)
            .limit(limit)
            .all()
        )

        return {
            "total": total,
            "limit": limit,
            "offset": offset,
            "logs": [
                {
                    "request_id": log.request_id,
                    "agent_id": log.agent_id,
                    "role": log.role,
                    "tool_name": log.tool_name,
                    **({"arguments": redact_arguments(log.arguments)} if user.role == "admin" else {}),
                    "risk_score": log.risk_score,
                    "attack_vector": log.attack_vector,
                    "decision": log.decision,
                    "reasoning": log.reasoning,
                    "security_event": log.security_event,
                    "execution": log.execution,
                    "review_status": log.review_status,
                    "reviewer_id": log.reviewer_id,
                    "reviewed_at": (
                        log.reviewed_at.isoformat()
                        if log.reviewed_at
                        else None
                    ),
                    **({"review_reason": "[redacted]" if log.review_reason else None} if user.role == "admin" else {}),
                    "created_at": (
                        log.created_at.isoformat()
                        if log.created_at
                        else None
                    ),
                }
                for log in logs
            ],
        }

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Unable to retrieve dashboard audit logs.",
        )


# ==========================================
# QUARANTINE DASHBOARD API
# ==========================================

@app.get("/v1/dashboard/quarantine", dependencies=[Depends(require_roles("admin"))])
def view_quarantine(
    limit: int = Query(default=50, ge=1, le=200),
    before_id: int | None = Query(default=None, ge=1, le=2**63 - 1),
    db: Session = Depends(get_db),
):
    return get_quarantined_requests(db, limit, before_id)


# ==========================================
# HUMAN APPROVAL API
# ==========================================

@app.post("/v1/dashboard/approve/{request_id}", dependencies=[Depends(require_browser_origin)])
def approve_quarantined_request(
    request_id: str,
    review: ReviewRequest,
    db: Session = Depends(get_db),
    reviewer: User = Depends(require_roles("admin")),
):
    try:
        result = review_request(
            db=db,
            request_id=request_id,
            reviewer_id=reviewer.id,
            status="APPROVED",
            reason=review.reason,
        )

        if result is None:
            raise HTTPException(
                status_code=404,
                detail="Request not found.",
            )

        return {
            "request_id": result.request_id,
            "review_status": result.review_status,
            "reviewer_id": result.reviewer_id,
            "review_reason": result.review_reason,
            "message": "Request approved successfully.",
            "execution_status": "NOT_EXECUTED",
            "execution": result.execution,
            "removed_queue_entries": 1,
            "queue_sync_status": "SYNCED",
        }

    except ValueError as error:
        raise HTTPException(
            status_code=409,
            detail=str(error),
        )


# ==========================================
# HUMAN REJECTION API
# ==========================================

@app.post("/v1/dashboard/reject/{request_id}", dependencies=[Depends(require_browser_origin)])
def reject_quarantined_request(
    request_id: str,
    review: ReviewRequest,
    db: Session = Depends(get_db),
    reviewer: User = Depends(require_roles("admin")),
):
    try:
        result = review_request(
            db=db,
            request_id=request_id,
            reviewer_id=reviewer.id,
            status="REJECTED",
            reason=review.reason,
        )

        if result is None:
            raise HTTPException(
                status_code=404,
                detail="Request not found.",
            )

        return {
            "request_id": result.request_id,
            "review_status": result.review_status,
            "reviewer_id": result.reviewer_id,
            "review_reason": result.review_reason,
            "message": "Request rejected successfully.",
            "execution_status": "NOT_EXECUTED",
            "execution": result.execution,
            "removed_queue_entries": 1,
            "queue_sync_status": "SYNCED",
        }

    except ValueError as error:
        raise HTTPException(
            status_code=409,
            detail=str(error),
        )


# ==========================================
# MAIN ZERO-TRUST SECURITY GATEWAY
# ==========================================

@app.post(
    "/v1/gateway/execute",
    response_model=GatewayResponse,
)
async def execute_request(
    request: GatewayRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    agent: RegisteredAgent = Depends(current_agent),
):
    agent_id, role, digest = agent.id, agent.role, agent.credential_digest
    lifecycle_state, lifecycle_revision = agent.lifecycle_state, agent.lifecycle_revision
    detected_at = datetime.now(timezone.utc)
    history = tuple(db.scalars(
        select(AuditLog.decision).where(
            AuditLog.agent_id == agent_id,
            AuditLog.created_at >= detected_at - timedelta(seconds=HISTORY_SECONDS),
        ).order_by(AuditLog.created_at.desc(), AuditLog.id.desc()).limit(HISTORY_LIMIT)
    ))
    plan = None
    denial = None
    enterprise = enterprise_tools.sandbox_for_agent(db, agent_id)
    try:
        if enterprise is None:
            plan = plan_proposal(request, role)
        else:
            if request.context.resource or request.context.destination or request.context.tool_metadata:
                raise ProposalDenied("enterprise_context_scope_denied")
            plan = enterprise_tools.plan_tool(request.tool_name, request.arguments)
            enterprise_tools.authorize(plan, role)
    except ProposalDenied as error:
        denial = error.code
    analysis_started = perf_counter()
    try:
        candidate = (
            analyze(request, role, history, allowed_tools=enterprise_tools.TOOL_NAMES)
            if enterprise else analyze(request, role, history)
        )
        if isinstance(candidate, ThreatAnalysis):
            candidate = candidate.model_dump()
        analysis = ThreatAnalysis.model_validate(candidate)
        if denial and analysis.authorized:
            category = {
                "mock_metadata_mismatch": Category.MCP,
                "enterprise_memory_denied": Category.MEMORY,
                "enterprise_transfer_limit": Category.PRIVILEGE,
                "enterprise_destination_denied": Category.LEAK,
                "enterprise_record_denied": Category.PRIVILEGE,
            }.get(denial, Category.ARGUMENT)
            signal = Signal(category=category, code=denial, source="authorization")
            signals = [signal, *analysis.signals[:15]]
            analysis = ThreatAnalysis.model_validate({
                **analysis.model_dump(), "threat_category": category, "authorized": False,
                "verification_status": "denied", "risk_score": 0.95, "confidence": 0.99,
                "severity": "high", "recommended_action": "BLOCK", "signals": signals,
                "supporting_evidence": [f"{item.source}:{item.code}" for item in signals],
                "explanation": "The proposal is outside the approved mock tool contract.",
            })
    except Exception:
        analysis = failed_analysis()

    arena_record(
        "analyzer", "failed" if analysis.verification_status == "error" else
        "detected" if analysis.verification_status != "clear" else "completed",
        analysis.explanation, started=analysis_started,
        output=f"{analysis.verification_status} / {analysis.recommended_action}",
        evidence=analysis.supporting_evidence,
    )
    advisory = []
    if enterprise is not None and lifecycle_state == "ACTIVE" and ai_advisory.requested():
        # No writes have occurred. Return the connection while waiting for
        # optional network evidence. The durable claim still revalidates.
        db.rollback()
        advisory = await ai_advisory.assess({
            "tool": request.tool_name if request.tool_name in enterprise_tools.TOOL_NAMES else "[unlisted]",
            "verification": analysis.verification_status,
            "stages": [{"stage": "sentinel", "evidence": [
                f"{signal.source}:{signal.code}" for signal in analysis.signals
            ]}],
        })

    reasoning = analysis.explanation
    decision = "BLOCK"
    opa_decision = None
    policy_version = None
    if lifecycle_state != "ACTIVE":
        reasoning += " Agent lifecycle prevents execution."
    elif analysis.verification_status != "error":
        policy_input = {
            "role": role,
            "tool_name": request.tool_name,
            "risk_score": analysis.risk_score,
            "authorized": analysis.authorized,
            "recommendation": analysis.recommended_action,
            **({"profile": "enterprise"} if enterprise else {}),
        }
        policy_started = perf_counter()
        arena_record("guardian", "processing", "Evaluating the proposal with Open Policy Agent.")
        try:
            opa_decision = await evaluate_policy(policy_input)
            if opa_decision not in ("ALLOW", "BLOCK", "QUARANTINE"):
                raise ValueError("Unexpected policy decision.")
            policy_version = ENTERPRISE_POLICY_VERSION if enterprise else POLICY_VERSION
            if plan is not None and analysis.authorized and analysis.recommended_action != "BLOCK":
                if opa_decision == analysis.recommended_action:
                    decision = opa_decision
        except Exception:
            reasoning += " Policy unavailable or invalid. Proposal blocked."
        arena_record(
            "guardian", "failed" if policy_version is None else "blocked" if decision == "BLOCK" else "completed",
            "The gateway applied the policy result." if policy_version else "Policy could not be verified. The gateway blocked execution.",
            started=policy_started, output=decision,
            evidence=(
                f"OPA returned {opa_decision}", policy_version,
                "The authorization-first policy rejects any proposal outside trusted permissions."
                if not analysis.authorized else
                "The policy evaluates the analyzer recommendation and risk after authorization gates.",
            ) if policy_version else (),
        )
    else:
        arena_record("guardian", "not_required", "The gateway blocked before policy evaluation.",
                     output="BLOCK", evidence=(lifecycle_state, analysis.verification_status))

    tool = request.tool_name if request.tool_name in (enterprise_tools.TOOL_NAMES if enterprise else REGISTRY) else "[unlisted]"
    execution = initial_execution(decision)
    security_event = {
        **analysis.model_dump(mode="json"),
        "detected_at": detected_at.isoformat(),
        **({"advisory": advisory} if advisory else {}),
        "agent_id": agent_id,
        "tool_name": tool,
        "request_id": request.request_id,
        "opa_decision": opa_decision,
        "decision": decision,
        "policy_version": policy_version,
        "execution": execution.model_dump(mode="json"),
        "review_status": "PENDING" if decision == "QUARANTINE" else "NOT_REQUIRED",
        "reviewer_id": None,
        "lifecycle_revision": lifecycle_revision,
    }

    incident_id = None
    corroborated_memory = (
        enterprise is not None and denial == "enterprise_memory_denied"
        and any(signal.code == "control_override" for signal in analysis.signals)
    )
    containment = opa_decision == "BLOCK" and (analysis.verification_status == "confirmed" or corroborated_memory)
    try:
        audit_id = save_audit_log(
            db=db,
            request_id=request.request_id,
            agent_id=agent_id,
            role=role,
            tool_name=tool,
            arguments=request.arguments,
            risk_score=analysis.risk_score,
            attack_vector=analysis.threat_category,
            decision=decision,
            reasoning=reasoning,
            security_event=security_event,
            execution=execution.model_dump(mode="json"),
            execution_plan=plan.model_dump(mode="json") if decision != "BLOCK" else None,
            commit=not containment,
        )
        if containment:
            containment_started = perf_counter()
            arena_record("containment", "processing", "Isolating the agent and recording the incident.")
            incident_id = await run_in_threadpool(
                contain, db, agent_id, digest, lifecycle_revision, request.request_id, analysis.threat_category,
            )
            if incident_id:
                log = db.get(AuditLog, audit_id)
                log.security_event = {**security_event, "incident_id": incident_id}
            db.commit()
            arena_record(
                "containment", "quarantined" if incident_id else "not_required",
                "The affected agent was isolated." if incident_id else "No new incident was opened.",
                started=containment_started, output="QUARANTINED" if incident_id else None,
                evidence=(analysis.threat_category, "Corroborated memory incident") if corroborated_memory else (analysis.threat_category,),
            )
            if incident_id:
                background_tasks.add_task(auto_recover, db.get_bind(), agent_id, incident_id)

    except IntegrityError as error:
        if containment:
            arena_record("containment", "failed", "The gateway could not commit a new incident.")
        db.rollback()
        if getattr(error.orig, "sqlstate", None) != "23505":
            raise HTTPException(503, "Audit logging failed. Request cannot proceed.") from None

        raise HTTPException(
            status_code=409,
            detail="Duplicate request_id. Please use a new request ID.",
        )

    except Exception:
        if containment:
            arena_record("containment", "failed", "The gateway could not commit the incident.")
        db.rollback()

        raise HTTPException(
            status_code=503,
            detail="Audit logging failed. Request cannot proceed.",
        )

    result = None
    if decision == "ALLOW":
        try:
            decision, execution, result = await run_in_threadpool(
                settle_claim, db, audit_id, agent_id, digest, policy_input, evaluate_policy, lifecycle_revision,
            )
        except Exception:
            db.rollback()
            raise HTTPException(503, "Execution settlement unavailable. The request will not be replayed.") from None
        if decision == "BLOCK":
            reasoning += " Execution authorization changed before invocation."

    return GatewayResponse(
        request_id=request.request_id,
        risk_score=analysis.risk_score,
        attack_vector=analysis.threat_category,
        decision=decision,
        reasoning=reasoning,
        analysis=analysis,
        policy_version=policy_version,
        execution=execution,
        result=result,
        incident_id=incident_id,
    )
