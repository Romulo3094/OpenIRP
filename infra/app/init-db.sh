#!/bin/sh
set -eu
export OPENIRP_RUNTIME_PASSWORD="$(cat /run/secrets/db_runtime_password)"
psql --no-psqlrc --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" --set ON_ERROR_STOP=1 <<'SQL'
\getenv runtime_password OPENIRP_RUNTIME_PASSWORD
CREATE ROLE openirp_runtime LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT PASSWORD :'runtime_password';
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
SQL
unset OPENIRP_RUNTIME_PASSWORD
