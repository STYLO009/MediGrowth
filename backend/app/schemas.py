"""Pydantic request/response schemas."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

Role = Literal["owner", "editor", "reviewer", "viewer"]


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ----- auth ---------------------------------------------------------- #

class RegisterIn(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    organisation_name: str | None = Field(default=None, max_length=255)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserOut(ORMModel):
    id: uuid.UUID
    email: EmailStr
    name: str


class OrgSummary(BaseModel):
    id: uuid.UUID
    name: str
    role: Role


class MeOut(BaseModel):
    user: UserOut
    organisations: list[OrgSummary]
    active_organisation_id: uuid.UUID | None


class CsrfOut(BaseModel):
    csrf_token: str


# ----- organisations ------------------------------------------------- #

class OrganisationOut(ORMModel):
    id: uuid.UUID
    name: str
    created_at: datetime


class CreateOrganisationIn(BaseModel):
    name: str = Field(min_length=1, max_length=255)


class MemberOut(BaseModel):
    user_id: uuid.UUID
    email: EmailStr
    name: str
    role: Role
    created_at: datetime


class AddMemberIn(BaseModel):
    email: EmailStr
    role: Role


class UpdateMemberIn(BaseModel):
    role: Role


class ActivateOut(BaseModel):
    active_organisation_id: uuid.UUID


# ----- audit --------------------------------------------------------- #

class AuditLogOut(ORMModel):
    id: uuid.UUID
    organisation_id: uuid.UUID | None
    action: str
    entity_type: str | None
    entity_id: str | None
    detail: dict[str, Any] | None
    user_id: uuid.UUID | None
    created_at: datetime


# ----- business profile ---------------------------------------------- #

BusinessType = Literal[
    "hospital", "clinic", "doctor", "diagnostic", "pharmacy", "startup", "agency"
]


class BusinessProfileIn(BaseModel):
    """Onboarding payload: one profile row per organisation (upsert)."""

    business_type: BusinessType
    brand_name: str = Field(min_length=1, max_length=255)
    city: str | None = Field(default=None, max_length=120)
    languages: list[str] = Field(default_factory=list, max_length=12)
    description: str | None = Field(default=None, max_length=4000)
    services: list[str] = Field(default_factory=list, max_length=40)
    target_audience: str | None = Field(default=None, max_length=2000)
    website: str | None = Field(default=None, max_length=512, pattern=r"^https?://\S+$")

    @field_validator("brand_name", mode="after")
    @classmethod
    def _strip_brand_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("brand_name cannot be blank")
        return value


class BusinessProfileOut(ORMModel):
    id: uuid.UUID
    organisation_id: uuid.UUID
    business_type: str
    brand_name: str
    city: str | None
    languages: list[Any] | None
    description: str | None
    services: list[Any] | None
    target_audience: str | None
    website: str | None
    created_at: datetime
    updated_at: datetime
