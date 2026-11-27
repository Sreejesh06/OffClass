#!/bin/sh
set -e

# Apply pending Prisma migrations safely before starting the API server.
# Dedicated worker containers set SKIP_MIGRATIONS=true and wait for `api` health.
if [ "${SKIP_MIGRATIONS:-false}" != "true" ]; then
  echo "[cryptid-entrypoint] Applying Prisma database migrations..."
  prisma migrate deploy
fi

exec "$@"
