"""Test fixtures.

Requires a running PostgreSQL (docker compose up -d postgres). Each test
run gets a throwaway database (`medigrowth_test`) migrated with the real
Alembic migrations, and the app connects through the restricted `mg_app`
role exactly like production.
"""

from __future__ import annotations

import os
import sys
import uuid
from pathlib import Path

import pytest

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

PG_HOST = os.environ.get("TEST_PG_HOST", "localhost")
PG_PORT = os.environ.get("TEST_PG_PORT", "5432")
PG_ADMIN_USER = os.environ.get("TEST_PG_ADMIN_USER", "postgres")
PG_ADMIN_PASSWORD = os.environ.get("TEST_PG_ADMIN_PASSWORD", "postgres")
TEST_DB = os.environ.get("TEST_DATABASE_NAME", "medigrowth_test")

ADMIN_URL = f"postgresql+psycopg2://{PG_ADMIN_USER}:{PG_ADMIN_PASSWORD}@{PG_HOST}:{PG_PORT}/postgres"
TEST_OWNER_URL = f"postgresql+psycopg2://mg_owner:mg_owner_secret@{PG_HOST}:{PG_PORT}/{TEST_DB}"
TEST_APP_URL = f"postgresql+psycopg2://mg_app:mg_app_secret@{PG_HOST}:{PG_PORT}/{TEST_DB}"

DEFAULT_PASSWORD = "Password123!"

# The application reads these at import time — set them before any app import.
os.environ["DATABASE_URL"] = TEST_APP_URL
os.environ["MIGRATE_DATABASE_URL"] = TEST_OWNER_URL
os.environ["SESSION_SECRET"] = "test-secret"
os.environ["COOKIE_SECURE"] = "false"

ROLE_SETUP = """
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'mg_owner') THEN
        CREATE ROLE mg_owner LOGIN PASSWORD 'mg_owner_secret';
    END IF;
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'mg_app') THEN
        CREATE ROLE mg_app LOGIN PASSWORD 'mg_app_secret';
    END IF;
END
$$;
ALTER ROLE mg_owner BYPASSRLS;
ALTER ROLE mg_app NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
"""


@pytest.fixture(scope="session", autouse=True)
def test_database():
    """Create a fresh test database and migrate it (once per pytest run)."""
    from sqlalchemy import create_engine, text

    admin = create_engine(ADMIN_URL, isolation_level="AUTOCOMMIT")
    with admin.connect() as conn:
        conn.execute(text(ROLE_SETUP))
        conn.execute(text(f'DROP DATABASE IF EXISTS "{TEST_DB}" WITH (FORCE)'))
        conn.execute(text(f'CREATE DATABASE "{TEST_DB}"'))
    admin.dispose()

    # PG15+: only the DB owner may CREATE in the public schema.
    test_admin_url = ADMIN_URL.rsplit("/", 1)[0] + f"/{TEST_DB}"
    test_admin = create_engine(test_admin_url, isolation_level="AUTOCOMMIT")
    with test_admin.connect() as conn:
        conn.execute(text("GRANT ALL ON SCHEMA public TO mg_owner WITH GRANT OPTION"))
    test_admin.dispose()

    from alembic import command
    from alembic.config import Config

    cfg = Config(str(BACKEND_DIR / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND_DIR / "alembic").replace("\\", "/"))
    command.upgrade(cfg, "head")
    yield


@pytest.fixture(scope="session")
def app():
    from app.main import create_app

    return create_app()


@pytest.fixture()
def client(app):
    from fastapi.testclient import TestClient

    return TestClient(app)


@pytest.fixture()
def client2(app):
    """Second browser session for multi-user tests."""
    from fastapi.testclient import TestClient

    return TestClient(app)


class Api:
    """Thin helper that handles CSRF token plumbing for tests."""

    def __init__(self, client):
        self.client = client

    def csrf(self) -> str:
        return self.client.get("/api/auth/csrf").json()["csrf_token"]

    def post(self, path: str, payload: dict | None = None, token: str | None = None):
        headers = {"X-CSRF-Token": token if token is not None else self.csrf()}
        return self.client.post(path, json=payload if payload is not None else {}, headers=headers)

    def register(self, email: str, org_name: str | None = None, name: str = "Test User",
                 password: str = DEFAULT_PASSWORD):
        payload = {"name": name, "email": email, "password": password}
        if org_name:
            payload["organisation_name"] = org_name
        return self.post("/api/auth/register", payload)

    def login(self, email: str, password: str = DEFAULT_PASSWORD):
        return self.post("/api/auth/login", {"email": email, "password": password})

    def logout(self):
        return self.post("/api/auth/logout")

    def activate(self, org_id: str):
        return self.post(f"/api/organisations/{org_id}/activate")

    def get(self, path: str):
        return self.client.get(path)


@pytest.fixture()
def api(client):
    return Api(client)


@pytest.fixture()
def api2(client2):
    return Api(client2)


@pytest.fixture()
def db():
    """A direct application-role session for RLS assertions."""
    from app.db import SessionLocal

    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


def new_uuid() -> str:
    return str(uuid.uuid4())
