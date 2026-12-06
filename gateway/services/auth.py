import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from functools import lru_cache
from uuid import UUID, uuid4

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from fastapi import Depends, HTTPException, Request, Response
from redis.exceptions import RedisError
from sqlalchemy import select
from sqlalchemy.orm import Session

from auth_models import RegisteredAgent, User, UserSession
from auth_settings import (
    ACCESS_COOKIE, ACCESS_SECONDS, ALLOWED_ORIGINS, REFRESH_COOKIE,
    SECURE_COOKIES, SESSION_SECONDS, signing_key,
)
from database import get_db
from services.cache import redis_client

password_hasher = PasswordHasher()
ISSUER = "agentlock"
AUDIENCE = "agentlock-dashboard"


def now():
    return datetime.now(timezone.utc)


@lru_cache
def dummy_hash():
    return password_hasher.hash(secrets.token_urlsafe(32))


def verify_password(user: User | None, password: str) -> bool:
    try:
        return password_hasher.verify(user.password_hash if user else dummy_hash(), password)
    except (VerificationError, InvalidHashError):
        return False


def unauthorized():
    return HTTPException(401, "Invalid or expired credentials.")


def require_browser_origin(request: Request):
    if (
        request.headers.get("origin") not in ALLOWED_ORIGINS
        or request.headers.get("x-agentlock-request") != "1"
    ):
        raise HTTPException(403, "Untrusted request origin.")


async def limit_auth(request: Request, action: str, email: str | None = None):
    ip = request.client.host if request.client else "unknown"
    buckets = [(f"{action}:ip:{ip}", 30)]
    if email is not None:
        buckets.append((f"{action}:account:{email}", 10))
    for bucket, limit in buckets:
        key = "agentlock:auth:rate:" + hashlib.sha256(bucket.encode()).hexdigest()
        try:
            count = await redis_client.eval(
                """
                local count = redis.call('INCR', KEYS[1])
                if count == 1 then redis.call('EXPIRE', KEYS[1], 60) end
                return count
                """,
                1, key,
            )
        except RedisError:
            raise HTTPException(503, "Authentication temporarily unavailable.") from None
        if count > limit:
            raise HTTPException(429, "Too many authentication attempts.", headers={"Retry-After": "60"})


def make_token(session: UserSession, kind: str) -> str:
    issued = now()
    access = kind == "access"
    expiry = min(issued + timedelta(seconds=ACCESS_SECONDS), session.expires_at) if access else session.expires_at
    return jwt.encode(
        {
            "iss": ISSUER, "aud": AUDIENCE, "sub": session.user_id, "sid": session.id,
            "iat": issued, "exp": expiry, "kind": kind,
            "jti": str(uuid4()) if access else session.refresh_id,
        },
        signing_key(), algorithm="HS256",
    )


def read_token(request: Request, kind: str):
    token = request.cookies.get(ACCESS_COOKIE if kind == "access" else REFRESH_COOKIE)
    if not token or len(token) > 2048:
        raise unauthorized()
    try:
        claims = jwt.decode(
            token, signing_key(), algorithms=["HS256"], issuer=ISSUER, audience=AUDIENCE,
            options={"require": ["sub", "sid", "iat", "exp", "kind", "jti", "iss", "aud"]},
        )
        if claims["kind"] != kind:
            raise ValueError
        for key in ("sub", "sid", "jti"):
            if str(UUID(claims[key])) != claims[key]:
                raise ValueError
        return claims
    except (jwt.InvalidTokenError, ValueError, TypeError, AttributeError):
        raise unauthorized() from None


def session_user(db: Session, claims: dict, *, lock: bool = False):
    query = select(UserSession).where(UserSession.id == claims["sid"])
    if lock:
        query = query.with_for_update()
    session = db.scalar(query)
    if (
        session is None or session.user_id != claims["sub"]
        or session.revoked_at is not None or session.expires_at <= now()
    ):
        raise unauthorized()
    user = db.get(User, session.user_id)
    if user is None or not user.enabled:
        raise unauthorized()
    return session, user


def current_user(request: Request, db: Session = Depends(get_db)) -> User:
    return session_user(db, read_token(request, "access"))[1]


def require_roles(*roles: str):
    def authorize(user: User = Depends(current_user)):
        if user.role not in roles:
            raise HTTPException(403, "Insufficient permissions.")
        return user
    return authorize


def set_session_cookies(response: Response, session: UserSession):
    lifetime = max(0, int((session.expires_at - now()).total_seconds()))
    for name, kind, duration in (
        (ACCESS_COOKIE, "access", min(lifetime, ACCESS_SECONDS)),
        (REFRESH_COOKIE, "refresh", lifetime),
    ):
        response.set_cookie(
            name, make_token(session, kind), max_age=duration, path="/",
            httponly=True, secure=SECURE_COOKIES, samesite="strict",
        )


def clear_session_cookies(response: Response):
    for name in (ACCESS_COOKIE, REFRESH_COOKIE):
        response.delete_cookie(name, path="/", httponly=True, secure=SECURE_COOKIES, samesite="strict")


def agent_digest(secret: str) -> str:
    return hashlib.sha256(secret.encode()).hexdigest()


def current_agent(request: Request, db: Session = Depends(get_db)) -> RegisteredAgent:
    scheme, _, credential = request.headers.get("authorization", "").partition(" ")
    agent_id, _, secret = credential.partition(".")
    if scheme.lower() != "bearer" or len(agent_id) != 36 or len(secret) != 43:
        raise unauthorized()
    agent = db.get(RegisteredAgent, agent_id)
    if (
        agent is None or not agent.enabled or agent.credential_digest is None
        or not hmac.compare_digest(agent.credential_digest, agent_digest(secret))
    ):
        raise unauthorized()
    return agent
