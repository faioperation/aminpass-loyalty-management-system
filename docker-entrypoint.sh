#!/bin/sh
# =============================================================================
# docker-entrypoint.sh — Backend startup script
# =============================================================================
# Responsibilities:
#   1. Wait for PostgreSQL to be ready
#   2. Run Prisma migrations
#   3. Run database seed (idempotent)
#   4. Start the Express server
# =============================================================================

set -e

echo "🚀 AminPass Backend — Starting..."
echo "   Environment : ${NODE_ENV:-production}"
echo "   Port        : ${PORT:-8001}"

# ── 1. Wait for PostgreSQL ────────────────────────────────────────────────────
wait_for_postgres() {
  echo "⏳ Waiting for PostgreSQL..."
  
  # Extract host and port from DATABASE_URL
  # Expected format: postgresql://user:pass@host:port/db
  DB_HOST=$(echo "$DATABASE_URL" | sed -E 's|.*@([^:/]+).*|\1|')
  DB_PORT=$(echo "$DATABASE_URL" | sed -E 's|.*:([0-9]+)/.*|\1|')
  DB_PORT="${DB_PORT:-5432}"

  MAX_RETRIES=30
  RETRY=0

  until nc -z "$DB_HOST" "$DB_PORT" 2>/dev/null; do
    RETRY=$((RETRY + 1))
    if [ "$RETRY" -ge "$MAX_RETRIES" ]; then
      echo "❌ PostgreSQL not available after ${MAX_RETRIES} attempts. Exiting."
      exit 1
    fi
    echo "   Attempt ${RETRY}/${MAX_RETRIES} — waiting 2s..."
    sleep 2
  done

  echo "✅ PostgreSQL is ready at ${DB_HOST}:${DB_PORT}"
}

# ── 2. Wait for Redis ─────────────────────────────────────────────────────────
wait_for_redis() {
  if [ -z "$REDIS_HOST" ] || [ -z "$REDIS_PORT" ]; then
    echo "⚠️  REDIS_HOST or REDIS_PORT not set — skipping Redis readiness check"
    return
  fi

  echo "⏳ Waiting for Redis at ${REDIS_HOST}:${REDIS_PORT}..."

  MAX_RETRIES=20
  RETRY=0

  until nc -z "$REDIS_HOST" "$REDIS_PORT" 2>/dev/null; do
    RETRY=$((RETRY + 1))
    if [ "$RETRY" -ge "$MAX_RETRIES" ]; then
      echo "❌ Redis not available after ${MAX_RETRIES} attempts. Exiting."
      exit 1
    fi
    echo "   Attempt ${RETRY}/${MAX_RETRIES} — waiting 2s..."
    sleep 2
  done

  echo "✅ Redis is ready at ${REDIS_HOST}:${REDIS_PORT}"
}

# ── 3. Run Prisma migrations ──────────────────────────────────────────────────
run_migrations() {
  echo "🔄 Running Prisma database migrations..."
  npx prisma migrate deploy
  echo "✅ Migrations completed"
}

# ── Main ──────────────────────────────────────────────────────────────────────
wait_for_postgres
wait_for_redis

# Install netcat if not available (Alpine image)
if ! command -v nc >/dev/null 2>&1; then
  apk add --no-cache netcat-openbsd 2>/dev/null || true
fi

run_migrations

echo "🌟 Starting Express server..."
exec "$@"
