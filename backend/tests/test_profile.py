"""Business profile (onboarding) tests: lifecycle, roles, tenancy, audit."""

from __future__ import annotations

from sqlalchemy import text

BASE_PROFILE = {
    "business_type": "clinic",
    "brand_name": "Sunrise Clinic",
    "city": "Kolkata",
    "languages": ["EN", "hi", "en"],
    "description": "Multi-speciality outpatient clinic.",
    "services": ["Cardiology", "  Dermatology  ", "Cardiology"],
    "target_audience": "Families in North Kolkata",
    "website": "https://sunrise.example",
}


def test_profile_requires_authentication(client):
    assert client.get("/api/business-profile").status_code == 401
    # Dependencies resolve before the endpoint, so no session → 401 even
    # with a CSRF token attached.
    assert (
        client.put(
            "/api/business-profile",
            json=BASE_PROFILE,
            headers={"X-CSRF-Token": "whatever"},
        ).status_code
        == 401
    )


def test_profile_starts_empty_and_upserts(api, api2):
    org = api.register("profile-owner@example.com").json()["active_organisation_id"]

    empty = api.get("/api/business-profile")
    assert empty.status_code == 200
    assert empty.json() is None

    created = api.client.put(
        "/api/business-profile",
        json=BASE_PROFILE,
        headers={"X-CSRF-Token": api.csrf()},
    )
    assert created.status_code == 200, created.text
    body = created.json()
    assert body["organisation_id"] == org
    assert body["brand_name"] == "Sunrise Clinic"
    # Normalisation: trimmed, lower-cased, de-duplicated.
    assert body["languages"] == ["en", "hi"]
    assert body["services"] == ["Cardiology", "Dermatology"]

    # Second save updates the same row instead of creating another.
    updated = api.client.put(
        "/api/business-profile",
        json={**BASE_PROFILE, "brand_name": "Sunrise Care Clinic"},
        headers={"X-CSRF-Token": api.csrf()},
    )
    assert updated.status_code == 200
    assert updated.json()["id"] == body["id"]
    assert updated.json()["brand_name"] == "Sunrise Care Clinic"

    fetched = api.get("/api/business-profile").json()
    assert fetched["brand_name"] == "Sunrise Care Clinic"
    assert fetched["id"] == body["id"]

    # A second organisation still starts empty (no leakage from org one).
    api2.register("profile-other@example.com")
    assert api2.get("/api/business-profile").json() is None


def test_profile_validation_rejects_bad_input(api):
    api.register("profile-valid@example.com")

    bad_type = api.client.put(
        "/api/business-profile",
        json={**BASE_PROFILE, "business_type": "restaurant"},
        headers={"X-CSRF-Token": api.csrf()},
    )
    assert bad_type.status_code == 422

    no_scheme = api.client.put(
        "/api/business-profile",
        json={**BASE_PROFILE, "website": "sunrise.example"},
        headers={"X-CSRF-Token": api.csrf()},
    )
    assert no_scheme.status_code == 422

    blank_name = api.client.put(
        "/api/business-profile",
        json={**BASE_PROFILE, "brand_name": "   "},
        headers={"X-CSRF-Token": api.csrf()},
    )
    assert blank_name.status_code == 422


def test_profile_requires_csrf_token(api):
    api.register("profile-csrf@example.com")
    r = api.client.put("/api/business-profile", json=BASE_PROFILE)
    assert r.status_code == 403
    assert "CSRF" in r.json()["detail"]


def test_viewer_cannot_edit_profile_but_can_read(api, api2):
    org = api.register("profile-editor-owner@example.com").json()[
        "active_organisation_id"
    ]
    api2.register("profile-viewer@example.com")
    added = api.post(
        f"/api/organisations/{org}/members",
        {"email": "profile-viewer@example.com", "role": "viewer"},
    )
    assert added.status_code == 201, added.text
    api2.activate(org)

    # Read is open to every member…
    assert api2.get("/api/business-profile").status_code == 200
    # …but writing needs the editor role or higher.
    denied = api2.client.put(
        "/api/business-profile",
        json=BASE_PROFILE,
        headers={"X-CSRF-Token": api2.csrf()},
    )
    assert denied.status_code == 403
    assert "editor" in denied.json()["detail"]

    # The owner (editor+) can save.
    allowed = api.client.put(
        "/api/business-profile",
        json=BASE_PROFILE,
        headers={"X-CSRF-Token": api.csrf()},
    )
    assert allowed.status_code == 200


def test_reviewer_cannot_edit_profile(api, api2):
    org = api.register("profile-reviewer-owner@example.com").json()[
        "active_organisation_id"
    ]
    api2.register("profile-reviewer@example.com")
    api.post(
        f"/api/organisations/{org}/members",
        {"email": "profile-reviewer@example.com", "role": "reviewer"},
    )
    api2.activate(org)

    denied = api2.client.put(
        "/api/business-profile",
        json=BASE_PROFILE,
        headers={"X-CSRF-Token": api2.csrf()},
    )
    assert denied.status_code == 403


def test_profile_is_tenant_scoped(api, api2, db):
    org_a = api.register("profile-tenant-a@example.com").json()[
        "active_organisation_id"
    ]
    api2.register("profile-tenant-b@example.com")

    r = api.client.put(
        "/api/business-profile",
        json={**BASE_PROFILE, "brand_name": "Clinic A"},
        headers={"X-CSRF-Token": api.csrf()},
    )
    assert r.status_code == 200

    # Org B cannot read org A's profile…
    assert api2.get("/api/business-profile").json() is None
    # …and saving their own does not touch org A's row.
    r_b = api2.client.put(
        "/api/business-profile",
        json={**BASE_PROFILE, "brand_name": "Clinic B"},
        headers={"X-CSRF-Token": api2.csrf()},
    )
    assert r_b.status_code == 200
    assert r_b.json()["organisation_id"] != org_a

    assert api.get("/api/business-profile").json()["brand_name"] == "Clinic A"

    # Two physical rows, one per organisation.
    db.execute(
        text("SELECT set_config('app.current_org_id', :v, false)"), {"v": org_a}
    )
    count_a = db.execute(
        text(
            "SELECT count(*) FROM business_profiles WHERE organisation_id = :o"
        ),
        {"o": org_a},
    ).scalar()
    assert count_a == 1


def test_profile_writes_audit(api, db):
    org = api.register("profile-audit@example.com").json()["active_organisation_id"]
    r = api.client.put(
        "/api/business-profile",
        json=BASE_PROFILE,
        headers={"X-CSRF-Token": api.csrf()},
    )
    assert r.status_code == 200

    db.execute(text("SELECT set_config('app.current_org_id', :v, false)"), {"v": org})
    rows = db.execute(
        text("SELECT action, entity_type FROM audit_logs WHERE action LIKE 'business_profile%'")
    ).all()
    assert rows, "expected a business_profile audit entry"
    assert rows[0][0] == "business_profile.create"
    assert rows[0][1] == "business_profile"
