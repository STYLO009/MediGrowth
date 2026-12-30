#!/bin/sh
# Creates the two database roles on first boot:
#   mg_owner — owns tables, runs migrations/seeds (BYPASSRLS)
#   mg_app   — the runtime role the API connects as (NOT the owner,
#              NOT a superuser, NO bypass => Row-Level Security applies)
set -e

MG_OWNER_PASSWORD="${MG_OWNER_PASSWORD:-mg_owner_secret}"
MG_APP_PASSWORD="${MG_APP_PASSWORD:-mg_app_secret}"

psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" <<SQL
DO \$\$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'mg_owner') THEN
        CREATE ROLE mg_owner LOGIN PASSWORD '${MG_OWNER_PASSWORD}';
    END IF;
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'mg_app') THEN
        CREATE ROLE mg_app LOGIN PASSWORD '${MG_APP_PASSWORD}';
    END IF;
END
\$\$;
ALTER ROLE mg_owner BYPASSRLS;
ALTER ROLE mg_app NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
SQL

echo "database roles ready: mg_owner (migrations), mg_app (application)"
