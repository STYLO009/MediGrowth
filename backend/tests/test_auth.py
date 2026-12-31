"""Authentication tests: registration, login, sessions, CSRF, hashing."""

from __future__ import annotations

from sqlalchemy import select, text

from app.models import User
from tests.conftest import DEFAULT_PASSWORD


def test_register_creates_user_org_and_session(api):
    r = api.register("asha@example.com", org_name="Sunrise Clinic", name="Asha")
    assert r.status_code == 201, r.text
    data = r.json()
    assert data["user"]["email"] == "asha@example.com"
    assert len(data["organisations"]) == 1
    assert data["organisations"][0]["role"] == "owner"
    assert data["organisations"][0]["name"] == "Sunrise Clinic"
    assert data["active_organisation_id"] is not None

    cookies = r.headers.get_list("set-cookie")
    session_cookie = next(c for c in cookies if c.startswith("mg_session="))
    csrf_cookie = next(c for c in cookies if c.startswith("csrf_token="))
    # Starlette serialises cookie attributes lower-case.
    assert "httponly" in session_cookie.lower()
    assert "samesite=lax" in session_cookie.lower()
    # The CSRF cookie must be readable by JavaScript.
    assert "httponly" not in csrf_cookie.lower()

    me = api.get("/api/auth/me")
    assert me.status_code == 200
    assert me.json()["user"]["email"] == "asha@example.com"


def test_register_duplicate_email_rejected(api):
    api.register("dup@example.com")
    r = api.register("dup@example.com")
    assert r.status_code == 409


def test_register_email_case_insensitive(api):
    api.register("Case@Example.com")
    r = api.register("case@example.com")
    assert r.status_code == 409


def test_register_rejects_short_password(api):
    r = api.register("weak@example.com", password="short")
    assert r.status_code == 422


def test_register_requires_csrf_token(client):
    r = client.post(
        "/api/auth/register",
        json={"name": "X", "email": "x@example.com", "password": DEFAULT_PASSWORD},
    )
    assert r.status_code == 403
    assert "CSRF" in r.json()["detail"]


def test_register_rejects_wrong_csrf_token(api):
    r = api.post(
        "/api/auth/register",
        {"name": "X", "email": "wrongcsrf@example.com", "password": DEFAULT_PASSWORD},
        token="not-the-cookie-value",
    )
    assert r.status_code == 403


def test_login_success_and_failure(api):
    api.register("login@example.com")
    api.logout()

    bad = api.login("login@example.com", password="WrongPass123!")
    assert bad.status_code == 401
    assert bad.json()["detail"] == "Invalid email or password"

    unknown = api.login("nobody@example.com")
    assert unknown.status_code == 401  # same message, no user enumeration

    ok = api.login("login@example.com")
    assert ok.status_code == 200
    assert ok.json()["user"]["email"] == "login@example.com"


def test_login_requires_csrf_token(client):
    r = client.post(
        "/api/auth/login", json={"email": "a@example.com", "password": DEFAULT_PASSWORD}
    )
    assert r.status_code == 403


def test_logout_invalidates_session(api):
    api.register("bye@example.com")
    assert api.get("/api/auth/me").status_code == 200
    r = api.logout()
    assert r.status_code == 204
    assert api.get("/api/auth/me").status_code == 401


def test_me_requires_authentication(client):
    assert client.get("/api/auth/me").status_code == 401


def test_password_is_argon2_hashed(api, db):
    email = "hash@example.com"
    api.register(email, password=DEFAULT_PASSWORD)
    user = db.execute(select(User).where(User.email == email)).scalar_one()
    assert user.password_hash.startswith("$argon2id$")
    assert DEFAULT_PASSWORD not in user.password_hash


def test_health_reports_app_role(client):
    r = client.get("/api/health")
    body = r.json()
    assert body["status"] == "ok"
    assert body["checks"]["database"] == "ok"
    # The app must be connected as the restricted role, never the owner.
    assert body["database_role"] == "mg_app"


def test_audit_records_login(api, db):
    r = api.register("audit@example.com")
    org_id = r.json()["active_organisation_id"]
    api.logout()
    api.login("audit@example.com")

    # audit_logs is RLS-scoped: query as a member of that organisation.
    db.execute(
        text("SELECT set_config('app.current_org_id', :v, false)"), {"v": org_id}
    )
    rows = db.execute(
        text("SELECT action FROM audit_logs WHERE action IN ('auth.register','auth.login')")
    ).all()
    actions = {r[0] for r in rows}
    assert "auth.register" in actions
    assert "auth.login" in actions
