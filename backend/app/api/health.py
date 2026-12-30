"""Health endpoint — verifies the pieces Milestone 1 depends on."""

from __future__ import annotations

from fastapi import APIRouter
from sqlalchemy import text

from ..config import settings
from ..db import engine

router = APIRouter(prefix="/api")


@router.get("/health")
def health() -> dict:
    checks: dict[str, str] = {}

    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        checks["database"] = "ok"
    except Exception as exc:  # pragma: no cover - reported, not raised
        checks["database"] = f"error: {exc.__class__.__name__}"

    try:
        import redis

        r = redis.Redis.from_url(settings.redis_url, socket_connect_timeout=2)
        r.ping()
        checks["redis"] = "ok"
    except Exception as exc:
        checks["redis"] = f"error: {exc.__class__.__name__}"

    status = "ok" if checks.get("database") == "ok" else "degraded"
    return {
        "status": status,
        "service": settings.app_name,
        "checks": checks,
        "database_role": _database_role(),
    }


def _database_role() -> str | None:
    """Show which DB role we are connected as (must be mg_app, not owner)."""
    try:
        with engine.connect() as conn:
            return conn.execute(text("SELECT current_user")).scalar()
    except Exception:
        return None
