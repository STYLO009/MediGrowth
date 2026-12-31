"""Auth, organisation and audit endpoints."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import select

from ..config import settings
from ..db import set_rls_context
from ..deps import (
    DbSession,
    get_current_user,
    get_optional_user,
    require_org_path,
    require_role,
    write_audit,
)
from ..models import AuditLog, Membership, Organisation, User
from ..schemas import (
    ActivateOut,
    AddMemberIn,
    AuditLogOut,
    CreateOrganisationIn,
    CsrfOut,
    LoginIn,
    MeOut,
    MemberOut,
    OrganisationOut,
    RegisterIn,
    UpdateMemberIn,
    UserOut,
)
from ..security import (
    enforce_csrf,
    ensure_csrf_cookie,
    hash_password,
    new_token,
    rotate_csrf_cookie,
    verify_password,
)

router = APIRouter(prefix="/api")


def _org_summaries(db, user: User) -> list[tuple[Organisation, str]]:
    rows = db.execute(
        select(Organisation, Membership.role)
        .join(Membership, Membership.organisation_id == Organisation.id)
        .where(Membership.user_id == user.id)
        .order_by(Organisation.created_at)
    ).all()
    return [(r[0], r[1]) for r in rows]


# ----- auth ---------------------------------------------------------- #

@router.get("/auth/csrf", response_model=CsrfOut)
def get_csrf(request: Request, response: Response) -> CsrfOut:
    return CsrfOut(csrf_token=ensure_csrf_cookie(request, response))


@router.post("/auth/register", response_model=MeOut, status_code=201)
def register(payload: RegisterIn, request: Request, response: Response, db: DbSession) -> MeOut:
    enforce_csrf(request)
    email = payload.email.lower()
    existing = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists")

    user = User(email=email, name=payload.name, password_hash=hash_password(payload.password))
    org = Organisation(name=payload.organisation_name or f"{payload.name}'s Organisation")
    db.add_all([user, org])
    db.flush()
    # The membership row must pass its own RLS WITH CHECK, so the new
    # user/org context has to be set before the insert (context is reset
    # once per request in get_db, not between queries).
    set_rls_context(db, user_id=str(user.id), org_id=str(org.id))
    db.add(Membership(organisation_id=org.id, user_id=user.id, role="owner"))
    db.flush()
    write_audit(
        db,
        action="auth.register",
        organisation_id=org.id,
        user_id=user.id,
        entity_type="user",
        entity_id=user.id,
        detail={"email": email},
    )
    _start_session(request, response, user, org)
    db.commit()
    return _me(db, user, org)


@router.post("/auth/login", response_model=MeOut)
def login(payload: LoginIn, request: Request, response: Response, db: DbSession) -> MeOut:
    enforce_csrf(request)
    email = payload.email.lower()
    user = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
    if user is None or not user.is_active or not verify_password(user.password_hash, payload.password):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    # No session exists yet, so get_current_user never ran: scope the
    # membership lookup to this user before resolving the primary org.
    set_rls_context(db, user_id=str(user.id), org_id=None)
    orgs = _org_summaries(db, user)
    primary = orgs[0][0] if orgs else None
    if primary:
        set_rls_context(db, user_id=str(user.id), org_id=str(primary.id))
    write_audit(
        db,
        action="auth.login",
        organisation_id=primary.id if primary else None,
        user_id=user.id,
        entity_type="user",
        entity_id=user.id,
    )
    _start_session(request, response, user, primary)
    db.commit()
    return _me(db, user, primary)


@router.post("/auth/logout", status_code=204)
def logout(request: Request, response: Response, db: DbSession, user=Depends(get_optional_user)) -> Response:
    if user is not None:
        org_id = request.session.get("org_id")
        set_rls_context(db, user_id=str(user.id), org_id=org_id)
        write_audit(
            db,
            action="auth.logout",
            organisation_id=uuid.UUID(str(org_id)) if org_id else None,
            user_id=user.id,
            entity_type="user",
            entity_id=user.id,
        )
        db.commit()
    request.session.clear()
    rotate_csrf_cookie(response, new_token(), secure=settings.cookie_secure)
    response.status_code = 204
    return response


@router.get("/auth/me", response_model=MeOut)
def me(request: Request, db: DbSession, user=Depends(get_current_user)) -> MeOut:
    orgs = _org_summaries(db, user)
    active = request.session.get("org_id")
    active_uuid = None
    if active:
        active_uuid = uuid.UUID(str(active))
        # Confirm the user is still a member (RLS scopes this query).
        if not any(o.id == active_uuid for o, _ in orgs):
            active_uuid = None
    return MeOut(
        user=UserOut.model_validate(user),
        organisations=[
            {"id": o.id, "name": o.name, "role": role} for o, role in orgs
        ],
        active_organisation_id=active_uuid,
    )


# ----- organisations ------------------------------------------------- #

@router.get("/organisations", response_model=list[OrganisationOut])
def list_organisations(db: DbSession, user=Depends(get_current_user)) -> list[OrganisationOut]:
    return [o for o, _ in _org_summaries(db, user)]


@router.post("/organisations", response_model=OrganisationOut, status_code=201)
def create_organisation(
    payload: CreateOrganisationIn,
    request: Request,
    response: Response,
    db: DbSession,
    user=Depends(get_current_user),
) -> OrganisationOut:
    enforce_csrf(request)
    org = Organisation(name=payload.name)
    db.add(org)
    db.flush()
    db.add(Membership(organisation_id=org.id, user_id=user.id, role="owner"))
    set_rls_context(db, user_id=str(user.id), org_id=str(org.id))
    write_audit(
        db,
        action="organisation.create",
        organisation_id=org.id,
        user_id=user.id,
        entity_type="organisation",
        entity_id=org.id,
        detail={"name": org.name},
    )
    db.commit()
    request.session["org_id"] = str(org.id)
    return OrganisationOut.model_validate(org)


@router.post("/organisations/{org_id}/activate", response_model=ActivateOut)
def activate_organisation(
    org_id: uuid.UUID,
    request: Request,
    db: DbSession,
    user=Depends(get_current_user),
) -> ActivateOut:
    enforce_csrf(request)
    membership = db.execute(
        select(Membership).where(Membership.organisation_id == org_id, Membership.user_id == user.id)
    ).scalar_one_or_none()
    if membership is None:
        raise HTTPException(status_code=404, detail="Organisation not found")
    request.session["org_id"] = str(org_id)
    return ActivateOut(active_organisation_id=org_id)


@router.get("/organisations/{org_id}", response_model=OrganisationOut)
def get_organisation(org_id: uuid.UUID, db: DbSession, _=Depends(require_org_path)) -> OrganisationOut:
    org = db.get(Organisation, org_id)
    if org is None:
        raise HTTPException(status_code=404, detail="Organisation not found")
    return OrganisationOut.model_validate(org)


# ----- members ------------------------------------------------------- #

@router.get("/organisations/{org_id}/members", response_model=list[MemberOut])
def list_members(org_id: uuid.UUID, db: DbSession, _=Depends(require_org_path)) -> list[MemberOut]:
    rows = db.execute(
        select(User, Membership)
        .join(Membership, Membership.user_id == User.id)
        .where(Membership.organisation_id == org_id)
        .order_by(Membership.created_at)
    ).all()
    return [
        MemberOut(
            user_id=u.id, email=u.email, name=u.name, role=m.role, created_at=m.created_at
        )
        for u, m in rows
    ]


@router.post("/organisations/{org_id}/members", response_model=MemberOut, status_code=201)
def add_member(
    org_id: uuid.UUID,
    payload: AddMemberIn,
    request: Request,
    db: DbSession,
    user=Depends(get_current_user),
    _=Depends(require_role("owner")),
    __=Depends(require_org_path),
) -> MemberOut:
    enforce_csrf(request)
    target = db.execute(select(User).where(User.email == payload.email.lower())).scalar_one_or_none()
    if target is None:
        raise HTTPException(status_code=404, detail="No user with that email — ask them to register first")
    existing = db.execute(
        select(Membership).where(Membership.organisation_id == org_id, Membership.user_id == target.id)
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="Already a member")
    membership = Membership(organisation_id=org_id, user_id=target.id, role=payload.role)
    db.add(membership)
    write_audit(
        db,
        action="member.add",
        organisation_id=org_id,
        user_id=user.id,
        entity_type="membership",
        entity_id=target.id,
        detail={"email": target.email, "role": payload.role},
    )
    db.commit()
    return MemberOut(
        user_id=target.id, email=target.email, name=target.name,
        role=payload.role, created_at=membership.created_at,
    )


def _owner_count(db, org_id: uuid.UUID) -> int:
    return len(
        db.execute(
            select(Membership).where(Membership.organisation_id == org_id, Membership.role == "owner")
        ).all()
    )


@router.patch("/organisations/{org_id}/members/{user_id}", response_model=MemberOut)
def update_member(
    org_id: uuid.UUID,
    user_id: uuid.UUID,
    payload: UpdateMemberIn,
    request: Request,
    db: DbSession,
    user=Depends(get_current_user),
    _=Depends(require_role("owner")),
    __=Depends(require_org_path),
) -> MemberOut:
    enforce_csrf(request)
    membership = db.execute(
        select(Membership).where(Membership.organisation_id == org_id, Membership.user_id == user_id)
    ).scalar_one_or_none()
    if membership is None:
        raise HTTPException(status_code=404, detail="Member not found")
    if membership.role == "owner" and payload.role != "owner" and _owner_count(db, org_id) <= 1:
        raise HTTPException(status_code=409, detail="Cannot demote the last owner")
    old = membership.role
    membership.role = payload.role
    write_audit(
        db,
        action="member.role_change",
        organisation_id=org_id,
        user_id=user.id,
        entity_type="membership",
        entity_id=user_id,
        detail={"from": old, "to": payload.role},
    )
    db.commit()
    target = db.get(User, user_id)
    return MemberOut(
        user_id=target.id, email=target.email, name=target.name,
        role=membership.role, created_at=membership.created_at,
    )


@router.delete("/organisations/{org_id}/members/{user_id}", status_code=204)
def remove_member(
    org_id: uuid.UUID,
    user_id: uuid.UUID,
    request: Request,
    db: DbSession,
    user=Depends(get_current_user),
    _=Depends(require_role("owner")),
    __=Depends(require_org_path),
) -> Response:
    enforce_csrf(request)
    membership = db.execute(
        select(Membership).where(Membership.organisation_id == org_id, Membership.user_id == user_id)
    ).scalar_one_or_none()
    if membership is None:
        raise HTTPException(status_code=404, detail="Member not found")
    if membership.role == "owner" and _owner_count(db, org_id) <= 1:
        raise HTTPException(status_code=409, detail="Cannot remove the last owner")
    db.delete(membership)
    write_audit(
        db,
        action="member.remove",
        organisation_id=org_id,
        user_id=user.id,
        entity_type="membership",
        entity_id=user_id,
    )
    db.commit()
    return Response(status_code=204)


# ----- audit --------------------------------------------------------- #

@router.get("/audit-logs", response_model=list[AuditLogOut])
def list_audit_logs(
    db: DbSession,
    _=Depends(require_role("owner")),
    limit: int = 50,
) -> list[AuditLogOut]:
    rows = db.execute(
        select(AuditLog).order_by(AuditLog.created_at.desc()).limit(min(limit, 200))
    ).scalars()
    return [AuditLogOut.model_validate(r) for r in rows]


# ----- helpers ------------------------------------------------------- #

def _start_session(request: Request, response: Response, user: User, org: Organisation | None) -> None:
    """Clear any old session and start a fresh, CSRF-bound one."""
    request.session.clear()
    request.session["user_id"] = str(user.id)
    request.session["org_id"] = str(org.id) if org else None
    nonce = new_token()
    request.session["csrf"] = nonce
    rotate_csrf_cookie(response, nonce, secure=settings.cookie_secure)


def _me(db, user: User, org: Organisation | None) -> MeOut:
    orgs = _org_summaries(db, user)
    return MeOut(
        user=UserOut.model_validate(user),
        organisations=[{"id": o.id, "name": o.name, "role": role} for o, role in orgs],
        active_organisation_id=org.id if org else None,
    )
