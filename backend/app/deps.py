"""FastAPI dependencies: session resolution, active org, role checks, CSRF."""

from __future__ import annotations

import uuid
from typing import Annotated, Callable

from fastapi import Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from .db import get_db, set_rls_context
from .models import AuditLog, Membership, Organisation, User
from .security import enforce_csrf

# Higher number = more power.
ROLE_ORDER = {"viewer": 0, "reviewer": 1, "editor": 2, "owner": 3}
ROLES = tuple(ROLE_ORDER)

DbSession = Annotated[Session, Depends(get_db)]


def get_current_user(request: Request, db: DbSession) -> User:
    user_id = request.session.get("user_id")
    if not user_id:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        uid = uuid.UUID(str(user_id))
    except ValueError:
        raise HTTPException(status_code=401, detail="Not authenticated")
    user = db.get(User, uid)
    if user is None or not user.is_active:
        raise HTTPException(status_code=401, detail="Not authenticated")
    # Scope subsequent queries (memberships) to this user.
    set_rls_context(db, user_id=str(user.id), org_id=None)
    return user


def get_optional_user(request: Request, db: DbSession) -> User | None:
    if not request.session.get("user_id"):
        return None
    try:
        return get_current_user(request, db)
    except HTTPException:
        return None


def get_active_org_id(
    request: Request,
    db: DbSession,
    user: Annotated[User, Depends(get_current_user)],
) -> uuid.UUID:
    """Resolve the active organisation, VERIFY membership, bind RLS context.

    RLS alone only proves the rows belong to *some* organisation — the
    membership check is what proves the caller is allowed in *this* one.
    """
    raw = request.session.get("org_id")
    org_id: uuid.UUID | None = None
    if raw:
        try:
            org_id = uuid.UUID(str(raw))
        except ValueError:
            org_id = None
    if org_id is None:
        # Fall back to the user's first membership, if any.
        membership = db.execute(
            select(Membership).where(Membership.user_id == user.id).limit(1)
        ).scalar_one_or_none()
        if membership:
            org_id = membership.organisation_id
            request.session["org_id"] = str(org_id)

    membership = None
    if org_id is not None:
        membership = db.execute(
            select(Membership).where(
                Membership.organisation_id == org_id, Membership.user_id == user.id
            )
        ).scalar_one_or_none()

    if org_id is None or membership is None:
        # Stale session org (membership revoked) — reset and report.
        request.session["org_id"] = None
        set_rls_context(db, user_id=str(user.id), org_id=None)
        raise HTTPException(status_code=403, detail="No active organisation")

    set_rls_context(db, user_id=str(user.id), org_id=str(org_id))
    return org_id


def require_membership(
    db: DbSession,
    org_id: Annotated[uuid.UUID, Depends(get_active_org_id)],
) -> uuid.UUID:
    """Any member of the active org (read access)."""
    return org_id


def require_org_path(
    org_id: uuid.UUID,
    active: Annotated[uuid.UUID, Depends(get_active_org_id)],
) -> uuid.UUID:
    """The {org_id} path parameter must match the active organisation."""
    if org_id != active:
        raise HTTPException(status_code=404, detail="Organisation not found")
    return org_id


def require_role(min_role: str) -> Callable:
    """Dependency factory: the active-org membership must be >= min_role."""
    if min_role not in ROLE_ORDER:
        raise ValueError(f"unknown role {min_role}")

    def checker(
        db: DbSession,
        user: Annotated[User, Depends(get_current_user)],
        org_id: Annotated[uuid.UUID, Depends(get_active_org_id)],
    ) -> uuid.UUID:
        membership = db.execute(
            select(Membership).where(
                Membership.organisation_id == org_id, Membership.user_id == user.id
            )
        ).scalar_one_or_none()
        if membership is None:
            raise HTTPException(status_code=403, detail="Not a member of this organisation")
        if ROLE_ORDER[membership.role] < ROLE_ORDER[min_role]:
            raise HTTPException(
                status_code=403,
                detail=(
                    f"This action requires the {min_role} role or higher "
                    f"(your role: {membership.role})"
                ),
            )
        return org_id

    return checker


csrf_protect_marker = enforce_csrf  # re-export for endpoint use


def write_audit(
    db: Session,
    *,
    action: str,
    organisation_id: uuid.UUID | None = None,
    user_id: uuid.UUID | None = None,
    entity_type: str | None = None,
    entity_id: str | None = None,
    detail: dict | None = None,
) -> None:
    db.add(
        AuditLog(
            organisation_id=organisation_id,
            user_id=user_id,
            action=action,
            entity_type=entity_type,
            entity_id=str(entity_id) if entity_id else None,
            detail=detail,
        )
    )
