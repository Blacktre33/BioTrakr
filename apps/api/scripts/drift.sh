#!/usr/bin/env bash
# Fails if the migrations and schema.prisma disagree. Needs SHADOW_DATABASE_URL:
# an empty database with TimescaleDB. CI and `pnpm db:drift` both run this.
#
# Prisma's shadow database never reports extensions, so the diff always
# "adds" them; those lines are ignored (CI checks the extensions directly).
set -euo pipefail
cd "$(dirname "$0")/.."
: "${SHADOW_DATABASE_URL:?set SHADOW_DATABASE_URL to an empty TimescaleDB database}"
diff=$(npx prisma migrate diff --from-migrations prisma/migrations \
  --to-schema-datamodel prisma/schema.prisma \
  --shadow-database-url "$SHADOW_DATABASE_URL" --script)
real=$(printf '%s\n' "$diff" | grep -vE '^\s*$|^-- |^CREATE EXTENSION IF NOT EXISTS ' || true)
if [ -n "$real" ]; then
  printf '%s\n' "$real" | head -60 | while IFS= read -r line; do
    if [ -n "${GITHUB_ACTIONS:-}" ]; then echo "::error title=Schema drift::$line"; else echo "$line"; fi
  done
  echo "Migrations and schema.prisma disagree: add a migration for the SQL above." >&2
  exit 1
fi
echo "Migrations match schema.prisma"
