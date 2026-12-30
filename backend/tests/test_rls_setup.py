"""Guards the security setup itself: the app role restrictions, table
ownership, and that RLS is enabled AND forced on every tenant table."""

from __future__ import annotations

from sqlalchemy import text

from app.models import TENANT_TABLES, USER_SCOPED_TABLES


def test_app_role_is_not_owner_or_superuser(db):
    row = db.execute(
        text(
            "SELECT rolsuper, rolbypassrls, rolcreaterole, rolcreatedb "
            "FROM pg_roles WHERE rolname = 'mg_app'"
        )
    ).one()
    assert row.rolsuper is False, "mg_app must not be a superuser"
    assert row.rolbypassrls is False, "mg_app must not bypass RLS"
    assert row.rolcreaterole is False
    assert row.rolcreatedb is False


def test_migration_role_can_bypass_rls(db):
    row = db.execute(
        text("SELECT rolbypassrls FROM pg_roles WHERE rolname = 'mg_owner'")
    ).one()
    assert row.rolbypassrls is True, "mg_owner needs BYPASSRLS (FORCE applies to owners too)"


def test_tables_owned_by_migration_role(db):
    rows = db.execute(
        text("SELECT tablename, tableowner FROM pg_tables WHERE schemaname = 'public'")
    ).all()
    assert rows, "expected tables"
    for tablename, owner in rows:
        assert owner == "mg_owner", f"{tablename} is owned by {owner}, expected mg_owner"
        assert owner != "mg_app"


def test_rls_enabled_and_forced_everywhere(db):
    tables = TENANT_TABLES + USER_SCOPED_TABLES
    rows = db.execute(
        text(
            "SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity "
            "FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace "
            "WHERE n.nspname = 'public' AND c.relkind = 'r'"
        )
    ).all()
    by_name = {r[0]: (r[1], r[2]) for r in rows}
    for table in tables:
        assert table in by_name, f"table {table} missing"
        enabled, forced = by_name[table]
        assert enabled, f"RLS not enabled on {table}"
        assert forced, f"RLS not forced on {table}"


def test_policies_exist(db):
    rows = db.execute(
        text(
            "SELECT tablename, policyname FROM pg_policies "
            "WHERE schemaname = 'public'"
        )
    ).all()
    policies = {r[0] for r in rows}
    for table in TENANT_TABLES:
        assert table in policies, f"no policy on {table}"
    assert "memberships" in policies
    # audit_logs has its own (org OR own-user) policy name.
    audit_policy = [r[1] for r in rows if r[0] == "audit_logs"]
    assert audit_policy == ["audit_visibility"]


def test_users_and_organisations_have_no_rls(db):
    """Root tables are intentionally open to the app role; access to them
    is still gated by server-side membership checks."""
    rows = db.execute(
        text(
            "SELECT c.relname, c.relrowsecurity FROM pg_class c "
            "JOIN pg_namespace n ON n.oid = c.relnamespace "
            "WHERE n.nspname = 'public' AND c.relname IN ('users', 'organisations')"
        )
    ).all()
    for name, enabled in rows:
        assert enabled is False, f"{name} should not have RLS"
