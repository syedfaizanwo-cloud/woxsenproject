import secrets
from datetime import timedelta
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from auth_models import RegisteredAgent, User, UserSession
from auth_settings import SESSION_SECONDS, signing_key
from database import get_db
from schemas.auth import AgentRegistration, LoginRequest
from services.auth import (
    agent_digest, clear_session_cookies, current_user, limit_auth, now, password_hasher,
    read_token, require_browser_origin, require_roles, session_user, set_session_cookies,
    unauthorized, verify_password,
)

auth_router = APIRouter(prefix="/v1/auth")
agent_router = APIRouter(prefix="/v1/agents", dependencies=[Depends(require_browser_origin)])


def public_user(user: User):
    return {"id": user.id, "email": user.email, "role": user.role}


@auth_router.post("/login", dependencies=[Depends(require_browser_origin)])
async def login(body: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    signing_key()
    await limit_auth(request, "login", body.email)
    return await run_in_threadpool(start_session, body, response, db)


def start_session(body: LoginRequest, response: Response, db: Session):
    user = db.scalar(select(User).where(User.email == body.email))
    if not verify_password(user, body.password) or user is None or not user.enabled:
        raise HTTPException(401, "Invalid email or password.")
    if password_hasher.check_needs_rehash(user.password_hash):
        user.password_hash = password_hasher.hash(body.password)
    session = UserSession(
        id=str(uuid4()), user_id=user.id, refresh_id=str(uuid4()),
        expires_at=now() + timedelta(seconds=SESSION_SECONDS),
    )
    db.add(session)
    db.commit()
    set_session_cookies(response, session)
    return public_user(user)


@auth_router.get("/me")
def me(user: User = Depends(current_user)):
    return public_user(user)


@auth_router.get("/check", status_code=204)
def check_session(request: Request, db: Session = Depends(get_db)):
    """Verify dashboard navigation without consuming a refresh token."""
    for kind in ("access", "refresh"):
        try:
            claims = read_token(request, kind)
            session, _ = session_user(db, claims)
            if kind == "access" or session.refresh_id == claims["jti"]:
                return
        except HTTPException as error:
            if error.status_code != 401:
                raise
    raise unauthorized()


@auth_router.post("/refresh", dependencies=[Depends(require_browser_origin)])
async def refresh(request: Request, response: Response, db: Session = Depends(get_db)):
    await limit_auth(request, "refresh")
    return await run_in_threadpool(rotate_session, request, response, db)


def rotate_session(request: Request, response: Response, db: Session):
    claims = read_token(request, "refresh")
    session, user = session_user(db, claims, lock=True)
    if session.refresh_id != claims["jti"]:
        session.revoked_at = now()
        db.commit()
        raise unauthorized()
    session.refresh_id = str(uuid4())
    db.commit()
    set_session_cookies(response, session)
    return public_user(user)


@auth_router.post("/logout", status_code=204, dependencies=[Depends(require_browser_origin)])
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    for kind in ("refresh", "access"):
        try:
            claims = read_token(request, kind)
        except HTTPException as error:
            if error.status_code != 401:
                raise
            continue
        session = db.get(UserSession, claims["sid"], with_for_update=True)
        if session is not None and session.user_id == claims["sub"] and session.revoked_at is None:
            session.revoked_at = now()
            db.commit()
        break
    clear_session_cookies(response)


@agent_router.post("", status_code=201)
def register_agent(
    body: AgentRegistration,
    user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    secret = secrets.token_urlsafe(32)
    agent = RegisteredAgent(
        id=str(uuid4()), name=body.name, role=body.role,
        credential_digest=agent_digest(secret), created_by=user.id,
    )
    db.add(agent)
    db.commit()
    return {"id": agent.id, "name": agent.name, "role": agent.role, "credential": f"{agent.id}.{secret}"}


@agent_router.post("/{agent_id}/revoke", status_code=204)
def revoke_agent(
    agent_id: UUID,
    user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    agent = db.get(RegisteredAgent, str(agent_id), with_for_update=True)
    if agent is None:
        raise HTTPException(404, "Agent not found.")
    agent.enabled = False
    agent.credential_digest = None
    db.commit()
