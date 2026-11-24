#!/usr/bin/env bash
# Throwaway Postgres for the Sprint 01 E2E (see docker-compose.e2e.yml).
# Runs once, at the first start of e2e-pg, from /docker-entrypoint-initdb.d. For each service it creates the database,
# applies the OFFICIAL DDL (infra/database/migrations, mounted read-only at /migrations) and gives the DML-only app
# role (created NOLOGIN by that DDL) a password, exactly like `infra/scripts/apply-migrations.mjs` does against Neon.
set -Eeuo pipefail

: "${E2E_APP_USER_PASSWORD:?E2E_APP_USER_PASSWORD is required (infra/docker/e2e.env)}"
MIGRATIONS_DIR=/migrations

psql_super() {
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" "$@"
}

create_database() { # $1 = database name (a constant below, never user input)
  local exists
  exists=$(psql_super --dbname postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '$1'")
  [ -n "$exists" ] || psql_super --dbname postgres -c "CREATE DATABASE $1"
}

apply_ddl() { # $1 = database, $2 = migration file
  psql_super --dbname "$1" --single-transaction -f "$MIGRATIONS_DIR/$2"
}

grant_login() { # $1 = role
  psql_super --dbname postgres -v role="$1" -v pw="$E2E_APP_USER_PASSWORD" <<'SQL'
ALTER ROLE :"role" WITH LOGIN PASSWORD :'pw';
SQL
}

provision() { # $1 = database, $2 = migration file, $3 = app role
  create_database "$1"
  apply_ddl "$1" "$2"
  grant_login "$3"
  echo "e2e-pg: $1 ready (role $3)"
}

provision symbiolink_identity_db 01_symbiolink_identity_db.sql identity_app_user
provision symbiolink_profile_db 02_symbiolink_profile_db.sql profile_app_user
provision symbiolink_payments_db 07_symbiolink_payments_db.sql payments_app_user
provision symbiolink_media_db 04_symbiolink_media_db.sql media_app_user
provision symbiolink_analytics_db 05_symbiolink_analytics_db.sql analytics_app_user
# Plan goes last: the healthcheck waits for its seed rows.
provision symbiolink_plan_db 03_symbiolink_plan_db.sql plan_app_user
