"""Database engine, sessions and Row-Level Security plumbing.

Every request runs inside a transaction in which we set two custom
PostgreSQL settings (session-scoped on the pooled connection, always
reset to default-deny at the start of each request in ``get_db``):

    app.current_user_id  – scopes user-owned rows (memberships)
    app.current_org_id   – scopes every tenant record (organisation_id)

The policies are `USING organisation_id = NULLIF(current_setting(...),'')::uuid`,
so an unset/empty value denies access by default. The application connects
as `mg_app`, a role that is neither the table owner nor a superuser and has
no BYPASSRLS attribute — RLS therefore applies to it with FORCE.
"""

from __future__ import annotations

from collections.abc import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

from .config import settings

engine = create_engine(settings.database_url, pool_pre_ping=True, future=True)

# Owner-role engine, used only by migrations and the seed command.
owner_engine = create_engine(settings.migrate_database_url, pool_pre_ping=True, future=True)

SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def set_rls_context(session: Session, user_id: str | None, org_id: str | None) -> None:
    """Set session-scoped RLS context on this session's connection.

    Session scope (not transaction-local) is deliberate: endpoints such as
    register/login commit mid-request and then keep querying — a
    transaction-local setting would vanish at that commit. The settings
    therefore persist on the pooled connection, which is why ``get_db``
    resets them to default-deny *before any query* on every request.
    """
    session.execute(
        text("SELECT set_config('app.current_user_id', :uid, false)"),
        {"uid": user_id or ""},
    )
    session.execute(
        text("SELECT set_config('app.current_org_id', :oid, false)"),
        {"oid": org_id or ""},
    )


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency: one transaction per request, RLS context reset."""
    session = SessionLocal()
    try:
        session.begin()
        # Default-deny context; dependencies refine it once the session
        # cookie has been resolved.
        set_rls_context(session, user_id=None, org_id=None)
        yield session
        # Endpoints may commit mid-request (register/login); only commit if
        # a transaction is still open.
        if session.in_transaction():
            session.commit()
    except Exception:
        if session.in_transaction():
            session.rollback()
        raise
    finally:
        session.close()
