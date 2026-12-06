import os
from functools import lru_cache
from urllib.parse import urlsplit

from dotenv import load_dotenv
from fastapi import HTTPException

load_dotenv()

ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("AUTH_ALLOWED_ORIGINS", "http://localhost:3000").split(",")
    if origin.strip()
]
SECURE_COOKIES = os.getenv("AUTH_SECURE_COOKIES", "true").lower() != "false"
COOKIE_PREFIX = "__Host-" if SECURE_COOKIES else ""
ACCESS_COOKIE = f"{COOKIE_PREFIX}agentlock_access"
REFRESH_COOKIE = f"{COOKIE_PREFIX}agentlock_refresh"
ACCESS_SECONDS = 300
SESSION_SECONDS = 8 * 60 * 60

for origin in ALLOWED_ORIGINS:
    parsed = urlsplit(origin)
    if (
        not parsed.hostname
        or "*" in origin
        or parsed.path
        or parsed.query
        or parsed.fragment
        or parsed.username is not None
        or (parsed.scheme != "https" and not (
            parsed.scheme == "http" and parsed.hostname in {"localhost", "127.0.0.1", "::1"}
        ))
        or (not SECURE_COOKIES and parsed.hostname not in {"localhost", "127.0.0.1", "::1"})
    ):
        raise RuntimeError("AUTH_ALLOWED_ORIGINS must contain exact trusted origins.")


@lru_cache
def signing_key() -> str:
    key = os.getenv("AUTH_JWT_SECRET", "")
    if len(key.encode()) < 32:
        raise HTTPException(503, "Authentication signing key is unavailable.")
    return key
