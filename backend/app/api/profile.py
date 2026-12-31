"""Business profile (onboarding) endpoints.

One profile row per organisation, created/updated by editors and above.
The row's existence is what the frontend treats as "onboarding complete".
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy import select

from ..deps import DbSession, require_membership, require_role, write_audit
from ..models import BusinessProfile
from ..schemas import BusinessProfileIn, BusinessProfileOut
from ..security import enforce_csrf

router = APIRouter(prefix="/api")


def _clean_list(values: list[str], *, lower: bool = False) -> list[str]:
    """Strip, drop empties, dedupe (order preserved)."""
    seen: set[str] = set()
    out: list[str] = []
    for raw in values:
        value = raw.strip()
        if lower:
            value = value.lower()
        if not value or value in seen:
            continue
        seen.add(value)
        out.append(value)
    return out


def _opt(value: str | None) -> str | None:
    """Empty string from a form means 'not provided'."""
    if value is None:
        return None
    value = value.strip()
    return value or None


@router.get("/business-profile", response_model=BusinessProfileOut | None)
def get_business_profile(
    db: DbSession,
    org_id=Depends(require_membership),
) -> BusinessProfileOut | None:
    return db.execute(
        select(BusinessProfile).where(BusinessProfile.organisation_id == org_id)
    ).scalar_one_or_none()


@router.put("/business-profile", response_model=BusinessProfileOut)
def upsert_business_profile(
    payload: BusinessProfileIn,
    request: Request,
    response: Response,
    db: DbSession,
    org_id=Depends(require_role("editor")),
) -> BusinessProfile:
    enforce_csrf(request)
    profile = db.execute(
        select(BusinessProfile).where(BusinessProfile.organisation_id == org_id)
    ).scalar_one_or_none()
    created = profile is None
    if profile is None:
        profile = BusinessProfile(organisation_id=org_id)
        db.add(profile)

    profile.business_type = payload.business_type
    profile.brand_name = payload.brand_name.strip()
    profile.city = _opt(payload.city)
    profile.languages = _clean_list(payload.languages, lower=True) or None
    profile.description = _opt(payload.description)
    profile.services = _clean_list(payload.services) or None
    profile.target_audience = _opt(payload.target_audience)
    profile.website = _opt(payload.website)
    db.flush()

    write_audit(
        db,
        action="business_profile.create" if created else "business_profile.update",
        organisation_id=org_id,
        entity_type="business_profile",
        entity_id=profile.id,
        detail={"brand_name": profile.brand_name, "business_type": profile.business_type},
    )
    db.commit()
    return profile
