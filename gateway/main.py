from fastapi import FastAPI, Depends, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from database import get_db
from models import AuditLog

from schemas.gateway import GatewayRequest, GatewayResponse
from schemas.review import ReviewRequest

from services.risk_analyzer import analyze_request
from services.opa_client import evaluate_policy
from services.audit_logger import save_audit_log

from services.quarantine import (
    add_to_quarantine,
    get_quarantined_requests,
    remove_from_quarantine,
)

from services.review_service import review_request


# ==========================================
# APPLICATION CONFIGURATION
# ==========================================

app = FastAPI(
    title="AgentLock Security Gateway",
    description="Zero-Trust Runtime Security for AI Agents",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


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


# ==========================================
# DASHBOARD AUDIT LOGS API
# ==========================================

@app.get("/v1/dashboard/logs")
def get_dashboard_logs(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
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
                    "arguments": log.arguments,
                    "risk_score": log.risk_score,
                    "attack_vector": log.attack_vector,
                    "decision": log.decision,
                    "reasoning": log.reasoning,
                    "review_status": log.review_status,
                    "reviewer_id": log.reviewer_id,
                    "reviewed_at": (
                        log.reviewed_at.isoformat()
                        if log.reviewed_at
                        else None
                    ),
                    "review_reason": log.review_reason,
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

@app.get("/v1/dashboard/quarantine")
async def view_quarantine():
    try:
        requests = await get_quarantined_requests()

        return {
            "total": len(requests),
            "requests": requests,
        }

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Unable to retrieve quarantine queue.",
        )


# ==========================================
# REDIS QUEUE SYNCHRONIZATION HELPER
# ==========================================

async def sync_reviewed_request(request_id: str):
    try:
        removed_count = await remove_from_quarantine(request_id)

        return {
            "removed_queue_entries": removed_count,
            "queue_sync_status": (
                "SYNCED"
                if removed_count > 0
                else "NOT_PRESENT_IN_QUEUE"
            ),
        }

    except Exception:
        return {
            "removed_queue_entries": 0,
            "queue_sync_status": "PENDING_RECONCILIATION",
        }


# ==========================================
# HUMAN APPROVAL API
# ==========================================

@app.post("/v1/dashboard/approve/{request_id}")
async def approve_quarantined_request(
    request_id: str,
    review: ReviewRequest,
    db: Session = Depends(get_db),
):
    try:
        result = review_request(
            db=db,
            request_id=request_id,
            reviewer_id=review.reviewer_id,
            status="APPROVED",
            reason=review.reason,
        )

        if result is None:
            raise HTTPException(
                status_code=404,
                detail="Request not found.",
            )

        queue_status = await sync_reviewed_request(request_id)

        return {
            "request_id": result.request_id,
            "review_status": result.review_status,
            "reviewer_id": result.reviewer_id,
            "review_reason": result.review_reason,
            "message": "Request approved successfully.",
            "execution_status": "NOT_EXECUTED",
            **queue_status,
        }

    except ValueError as error:
        raise HTTPException(
            status_code=409,
            detail=str(error),
        )


# ==========================================
# HUMAN REJECTION API
# ==========================================

@app.post("/v1/dashboard/reject/{request_id}")
async def reject_quarantined_request(
    request_id: str,
    review: ReviewRequest,
    db: Session = Depends(get_db),
):
    try:
        result = review_request(
            db=db,
            request_id=request_id,
            reviewer_id=review.reviewer_id,
            status="REJECTED",
            reason=review.reason,
        )

        if result is None:
            raise HTTPException(
                status_code=404,
                detail="Request not found.",
            )

        queue_status = await sync_reviewed_request(request_id)

        return {
            "request_id": result.request_id,
            "review_status": result.review_status,
            "reviewer_id": result.reviewer_id,
            "review_reason": result.review_reason,
            "message": "Request rejected successfully.",
            "execution_status": "NOT_EXECUTED",
            **queue_status,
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
    db: Session = Depends(get_db),
):

    # 1. Analyze incoming request

    analysis = analyze_request(
        request.tool_name,
        request.arguments,
    )

    risk_score = analysis["risk_score"]
    attack_vector = analysis["attack_vector"]
    reasoning = analysis["reasoning"]

    # 2. Evaluate security policy through OPA

    policy_input = {
        "role": request.role,
        "tool_name": request.tool_name,
        "risk_score": risk_score,
    }

    try:
        decision = await evaluate_policy(policy_input)

    except Exception:
        decision = "BLOCK"

        reasoning += (
            " OPA unavailable: request blocked for safety."
        )

    # 3. Store suspicious requests in Redis

    if decision == "QUARANTINE":
        try:
            await add_to_quarantine(
                request.model_dump()
            )

        except Exception:
            decision = "BLOCK"

            reasoning += (
                " Quarantine service unavailable: request blocked."
            )

    # 4. Record security decision in PostgreSQL

    try:
        save_audit_log(
            db=db,
            request_id=request.request_id,
            agent_id=request.agent_id,
            role=request.role,
            tool_name=request.tool_name,
            arguments=request.arguments,
            risk_score=risk_score,
            attack_vector=attack_vector,
            decision=decision,
            reasoning=reasoning,
        )

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="Duplicate request_id. Please use a new request ID.",
        )

    except Exception:
        db.rollback()

        raise HTTPException(
            status_code=503,
            detail="Audit logging failed. Request cannot proceed.",
        )

    # 5. Return security decision

    return GatewayResponse(
        request_id=request.request_id,
        risk_score=risk_score,
        attack_vector=attack_vector,
        decision=decision,
        reasoning=reasoning,
    )