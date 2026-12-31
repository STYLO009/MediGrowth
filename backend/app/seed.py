"""Seed command: creates two demo organisations that cannot read each
other's data.

Run:  python -m app.seed                   (locally)
      docker compose run --rm backend python -m app.seed
"""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import sessionmaker

from .db import owner_engine
from .models import BusinessProfile, Competitor, Membership, MarketingGoal, Organisation, User
from .security import hash_password

DEMO_PASSWORD = "DemoPass123!"

DEMO_ORGS = [
    {
        # .test is a reserved TLD that pydantic's EmailStr rejects, so the
        # demo logins live under example.com (also clearly non-real).
        "user_email": "owner@sunrise.example.com",
        "user_name": "Asha Verma",
        "org_name": "Sunrise Multi-Speciality Clinic",
        "profile": {
            "business_type": "clinic",
            "brand_name": "Sunrise Multi-Speciality Clinic",
            "city": "Kolkata",
            "languages": ["en", "hi", "bn"],
            "description": "Multi-speciality outpatient clinic with cardiology and dermatology.",
            "services": ["Cardiology", "Dermatology", "General Medicine"],
            "target_audience": "Families in North Kolkata aged 30-60",
            "website": "https://sunrise-clinic.example",
        },
        "competitors": [
            {"name": "CarePlus Polyclinic", "url": "https://careplus.example"},
        ],
        "goal": {
            "title": "Grow local patient enquiries by 20% in 30 days",
            "goal_type": "leads",
            "details": {"channel_focus": ["whatsapp", "instagram"]},
        },
    },
    {
        "user_email": "owner@medfirst.example.com",
        "user_name": "Rahul Sen",
        "org_name": "MedFirst Diagnostics",
        "profile": {
            "business_type": "diagnostic",
            "brand_name": "MedFirst Diagnostics",
            "city": "Bengaluru",
            "languages": ["en", "hi"],
            "description": "Pathology and imaging centre with home sample collection.",
            "services": ["Pathology", "Imaging", "Home Collection"],
            "target_audience": "Urban professionals and senior citizens",
            "website": "https://medfirst.example",
        },
        "competitors": [
            {"name": "HealthCheck Labs", "url": "https://healthcheck.example"},
        ],
        "goal": {
            "title": "Book more home-collection appointments this month",
            "goal_type": "leads",
            "details": {"channel_focus": ["whatsapp", "google"]},
        },
    },
]


def seed() -> None:
    Session = sessionmaker(bind=owner_engine, expire_on_commit=False)
    db = Session()
    try:
        for spec in DEMO_ORGS:
            user = db.execute(select(User).where(User.email == spec["user_email"])).scalar_one_or_none()
            if user is None:
                user = User(
                    email=spec["user_email"],
                    name=spec["user_name"],
                    password_hash=hash_password(DEMO_PASSWORD),
                )
                db.add(user)
                db.flush()

            org = db.execute(
                select(Organisation).where(Organisation.name == spec["org_name"])
            ).scalar_one_or_none()
            if org is None:
                org = Organisation(name=spec["org_name"])
                db.add(org)
                db.flush()

            membership = db.execute(
                select(Membership).where(
                    Membership.organisation_id == org.id, Membership.user_id == user.id
                )
            ).scalar_one_or_none()
            if membership is None:
                db.add(Membership(organisation_id=org.id, user_id=user.id, role="owner"))

            profile = db.execute(
                select(BusinessProfile).where(BusinessProfile.organisation_id == org.id)
            ).scalar_one_or_none()
            if profile is None:
                db.add(BusinessProfile(organisation_id=org.id, **spec["profile"]))

            for comp in spec["competitors"]:
                exists = db.execute(
                    select(Competitor).where(
                        Competitor.organisation_id == org.id, Competitor.name == comp["name"]
                    )
                ).scalar_one_or_none()
                if exists is None:
                    db.add(Competitor(organisation_id=org.id, **comp))

            goal_exists = db.execute(
                select(MarketingGoal).where(
                    MarketingGoal.organisation_id == org.id,
                    MarketingGoal.title == spec["goal"]["title"],
                )
            ).scalar_one_or_none()
            if goal_exists is None:
                db.add(
                    MarketingGoal(
                        organisation_id=org.id,
                        title=spec["goal"]["title"],
                        goal_type=spec["goal"]["goal_type"],
                        details=spec["goal"]["details"],
                        created_by=user.id,
                    )
                )

            print(
                f"seeded: {spec['org_name']} "
                f"(owner login: {spec['user_email']}, password {DEMO_PASSWORD})"
            )

        db.commit()
        orgs = db.execute(select(Organisation)).scalars().all()
        print(f"total organisations in database: {len(orgs)}")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
