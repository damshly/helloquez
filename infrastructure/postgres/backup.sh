#!/usr/bin/env bash
set -euo pipefail

# Run on the Docker host. Keep the destination outside the repository and
# copy it off-host. Test a restore before relying on this backup.
DEST="${1:-/var/backups/helloquez}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$DEST"

docker compose \
  -f "$(dirname "$0")/../compose/compose.prod.yml" \
  exec -T postgres \
  pg_dump --username=helloquez --dbname=helloquez --format=custom --no-owner \
  > "$DEST/helloquez-$STAMP.dump"

find "$DEST" -name 'helloquez-*.dump' -mtime +14 -delete
echo "backup written to $DEST/helloquez-$STAMP.dump"
