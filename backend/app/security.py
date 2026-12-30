"""Password hashing, session cookies and CSRF protection.

- Passwords: Argon2id (argon2-cffi).
- Session: signed, httpOnly, SameSite cookie handled by Starlette's
  SessionMiddleware (configured in main.py); the cookie only stores
  user_id, active organisation and a CSRF nonce.
- CSRF: double-submit. A readable `csrf_token` cookie must be echoed in
  the `X-CSRF-Token` header on every mutating request, and once a session
  exists the header must also match the nonce stored inside the signed
  session cookie.
"""

from __future__ import annotations

import hmac
import secrets

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from fastapi import HTTPException, Request

CSRF_COOKIE = "csrf_token"
CSRF_HEADER = "X-CSRF-Token"

_hasher = PasswordHasher()


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def new_token() -> str:
    return secrets.token_urlsafe(32)


def ensure_csrf_cookie(request: Request, response) -> str:
    """Return the CSRF token for this browser, creating it if needed."""
    token = request.cookies.get(CSRF_COOKIE)
    if not token:
        token = new_token()
        response.set_cookie(
            CSRF_COOKIE,
            token,
            max_age=None,
            httponly=False,  # must be readable by the SPA
            samesite="lax",
            secure=request.app.state.settings.cookie_secure,
            path="/",
        )
    return token


def rotate_csrf_cookie(response, token: str, secure: bool = False) -> None:
    response.set_cookie(
        CSRF_COOKIE,
        token,
        httponly=False,
        samesite="lax",
        secure=secure,
        path="/",
    )


def enforce_csrf(request: Request) -> None:
    """Reject mutating requests that don't carry a matching CSRF token."""
    cookie = request.cookies.get(CSRF_COOKIE, "")
    header = request.headers.get(CSRF_HEADER, "")
    if not cookie or not header or not hmac.compare_digest(cookie, header):
        raise HTTPException(status_code=403, detail="CSRF token missing or invalid")
    session_nonce = request.session.get("csrf")
    if session_nonce and not hmac.compare_digest(session_nonce, header):
        raise HTTPException(status_code=403, detail="CSRF token does not match session")
