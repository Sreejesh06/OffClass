#!/usr/bin/env bash
set -euo pipefail

# Wait for PostgreSQL to accept local connections during initdb
until pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"; do
  echo "Waiting for PostgreSQL..."
  sleep 2
done

# Create or update the least-privilege `cryptid_app` role and grant Postgres 15/16+ schema & default privileges.
# Note: PostgreSQL 15+ revoked CREATE ON SCHEMA public from PUBLIC by default, and Prisma migrations run via
# DIRECT_URL as $POSTGRES_USER, so ALTER DEFAULT PRIVILEGES FOR ROLE "$POSTGRES_USER" ensures every table and
# sequence created by future migrations is automatically accessible to `cryptid_app`.
psql -v ON_ERROR_STOP=1 \
  --username "$POSTGRES_USER" \
  --dbname "$POSTGRES_DB" \
  -v app_db_password="${APP_DB_PASSWORD:-app_password}" <<-EOSQL
    SELECT 'CREATE ROLE cryptid_app WITH LOGIN'
    WHERE NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'cryptid_app')\gexec

    ALTER ROLE cryptid_app WITH LOGIN PASSWORD :'app_db_password';

    GRANT CONNECT ON DATABASE "$POSTGRES_DB" TO cryptid_app;
    GRANT USAGE, CREATE ON SCHEMA public TO cryptid_app;

    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO cryptid_app;
    GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO cryptid_app;

    ALTER DEFAULT PRIVILEGES FOR ROLE "$POSTGRES_USER" IN SCHEMA public
        GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO cryptid_app;
    ALTER DEFAULT PRIVILEGES FOR ROLE "$POSTGRES_USER" IN SCHEMA public
        GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO cryptid_app;
EOSQL
