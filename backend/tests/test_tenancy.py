"""Tenant isolation tests: two organisations must never see each other's
data — at the API layer and directly at the PostgreSQL RLS layer."""

from __future__ import annotations

import uuid

import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError


def _set_context(db, org_id: str | None = None, user_id: str | None = None) -> None:
    db.execute(text("SELECT set_config('app.current_org_id', :v, true)"), {"v": org_id or ""})
    db.execute(text("SELECT set_config('app.current_user_id', :v, true)"), {"v": user_id or ""})


def _register_two_organisations(api, api2):
    # The test database persists across the session: make emails unique
    # per call so a later test never trips the 409 duplicate guard.
    tag = uuid.uuid4().hex[:8]
    r1 = api.register(f"org1-{tag}@example.com", org_name="Org One")
    r2 = api2.register(f"org2-{tag}@example.com", org_name="Org Two")
    assert r1.status_code == 201 and r2.status_code == 201
    return r1.json()["active_organisation_id"], r2.json()["active_organisation_id"]


# --------------------------------------------------------------------- #
# API layer
# --------------------------------------------------------------------- #

def test_org_lists_are_isolated(api, api2):
    org1, org2 = _register_two_organisations(api, api2)
    ids1 = [o["id"] for o in api.get("/api/organisations").json()]
    ids2 = [o["id"] for o in api2.get("/api/organisations").json()]
    assert org1 in ids1 and org2 not in ids1
    assert org2 in ids2 and org1 not in ids2


def test_cannot_activate_foreign_organisation(api, api2):
    _, org2 = _register_two_organisations(api, api2)
    r = api.activate(org2)
    assert r.status_code == 404


def test_foreign_org_members_are_invisible(api, api2):
    _, org2 = _register_two_organisations(api, api2)
    # 404: the path org is not the caller's active org.
    assert api.get(f"/api/organisations/{org2}/members").status_code == 404
    assert api.get(f"/api/organisations/{org2}").status_code == 404


def test_owner_cannot_mutate_foreign_org_members(api, api2):
    _, org2 = _register_two_organisations(api, api2)
    r = api.post(
        f"/api/organisations/{org2}/members",
        {"email": "intruder@example.com", "role": "owner"},
    )
    assert r.status_code == 404


def test_audit_logs_are_scoped_to_active_org(api, api2):
    org1, org2 = _register_two_organisations(api, api2)
    logs = api.get("/api/audit-logs?limit=200").json()
    assert logs, "expected audit rows for org one"
    for entry in logs:
        assert entry["organisation_id"] == org1
        assert entry["organisation_id"] != org2
    logs2 = api2.get("/api/audit-logs?limit=200").json()
    for entry in logs2:
        assert entry["organisation_id"] == org2


# --------------------------------------------------------------------- #
# PostgreSQL Row-Level Security (application role, no API in the way)
# --------------------------------------------------------------------- #

def test_rls_hides_rows_from_other_organisation(db):
    org_a = str(uuid.uuid4())
    org_b = str(uuid.uuid4())
    row_id = str(uuid.uuid4())

    # Real parent rows: marketing_goals.organisation_id has a foreign key.
    db.execute(
        text("INSERT INTO organisations (id, name) VALUES (:a, 'Org A'), (:b, 'Org B')"),
        {"a": org_a, "b": org_b},
    )
    db.commit()

    _set_context(db, org_id=org_a)
    db.execute(
        text(
            "INSERT INTO marketing_goals (id, organisation_id, title, goal_type) "
            "VALUES (:id, :org, 'Goal A', 'leads')"
        ),
        {"id": row_id, "org": org_a},
    )
    db.commit()

    # Same org: visible.
    _set_context(db, org_id=org_a)
    count_a = db.execute(text("SELECT count(*) FROM marketing_goals")).scalar()
    assert count_a == 1

    # Other org: invisible.
    _set_context(db, org_id=org_b)
    count_b = db.execute(text("SELECT count(*) FROM marketing_goals")).scalar()
    assert count_b == 0

    # No org context at all: invisible (default deny).
    _set_context(db, org_id=None)
    count_none = db.execute(text("SELECT count(*) FROM marketing_goals")).scalar()
    assert count_none == 0


def test_rls_blocks_writing_into_foreign_organisation(db):
    org_a = str(uuid.uuid4())
    org_b = str(uuid.uuid4())

    _set_context(db, org_id=org_a)
    with pytest.raises(DBAPIError) as excinfo:
        db.execute(
            text(
                "INSERT INTO marketing_goals (id, organisation_id, title, goal_type) "
                "VALUES (:id, :org, 'Injected', 'leads')"
            ),
            {"id": str(uuid.uuid4()), "org": org_b},
        )
        db.commit()
    assert "row-level security" in str(excinfo.value).lower()
    db.rollback()


def test_rls_blocks_writing_without_org_context(db):
    org_a = str(uuid.uuid4())
    _set_context(db, org_id=None)
    with pytest.raises(DBAPIError):
        db.execute(
            text(
                "INSERT INTO marketing_goals (id, organisation_id, title, goal_type) "
                "VALUES (:id, :org, 'Anonymous', 'leads')"
            ),
            {"id": str(uuid.uuid4()), "org": org_a},
        )
        db.rollback()


def test_memberships_rls_scopes_by_user(db, api, api2):
    r1 = api.register("member1@example.com", org_name="Member Org 1")
    r2 = api2.register("member2@example.com", org_name="Member Org 2")
    user1 = r1.json()["user"]["id"]
    user2 = r2.json()["user"]["id"]

    _set_context(db, user_id=user1)
    rows1 = db.execute(text("SELECT user_id::text FROM memberships")).all()
    assert [r[0] for r in rows1] == [user1]

    _set_context(db, user_id=user2)
    rows2 = db.execute(text("SELECT user_id::text FROM memberships")).all()
    assert [r[0] for r in rows2] == [user2]

    _set_context(db, user_id=None)
    rows_none = db.execute(text("SELECT count(*) FROM memberships")).scalar()
    assert rows_none == 0


# --------------------------------------------------------------------- #
# Roles
# --------------------------------------------------------------------- #

def test_viewer_cannot_manage_members(api, api2):
    org1 = api.register("owner-role@example.com", org_name="Role Org").json()[
        "active_organisation_id"
    ]
    api2.register("viewer-role@example.com")

    # Owner invites the viewer into the organisation.
    added = api.post(
        f"/api/organisations/{org1}/members",
        {"email": "viewer-role@example.com", "role": "viewer"},
    )
    assert added.status_code == 201, added.text

    # Viewer switches to the organisation and tries to invite someone.
    api2.activate(org1)
    assert api2.get("/api/auth/me").json()["active_organisation_id"] == org1
    denied = api2.post(
        f"/api/organisations/{org1}/members",
        {"email": "anyone@example.com", "role": "viewer"},
    )
    assert denied.status_code == 403
    assert "viewer" in denied.json()["detail"]


def test_last_owner_cannot_be_demoted_or_removed(api, api2):
    org1 = api.register("only-owner@example.com", org_name="Owner Org").json()[
        "active_organisation_id"
    ]
    owner_id = api.get("/api/auth/me").json()["user"]["id"]

    demote = api.client.patch(
        f"/api/organisations/{org1}/members/{owner_id}",
        json={"role": "editor"},
        headers={"X-CSRF-Token": api.csrf()},
    )
    assert demote.status_code == 409

    remove = api.client.delete(
        f"/api/organisations/{org1}/members/{owner_id}",
        headers={"X-CSRF-Token": api.csrf()},
    )
    assert remove.status_code == 409


def test_member_role_change_roundtrip(api, api2):
    org1 = api.register("roundtrip-owner@example.com", org_name="Roundtrip Org").json()[
        "active_organisation_id"
    ]
    api2.register("roundtrip-editor@example.com")
    api.post(
        f"/api/organisations/{org1}/members",
        {"email": "roundtrip-editor@example.com", "role": "viewer"},
    )

    api2.activate(org1)
    # Viewer can read members...
    members = api2.get(f"/api/organisations/{org1}/members")
    assert members.status_code == 200
    assert len(members.json()) == 2
    # ...but cannot promote themselves (needs owner).
    target = next(m for m in members.json() if m["email"] == "roundtrip-editor@example.com")
    promote = api2.client.patch(
        f"/api/organisations/{org1}/members/{target['user_id']}",
        json={"role": "owner"},
        headers={"X-CSRF-Token": api2.csrf()},
    )
    assert promote.status_code == 403
