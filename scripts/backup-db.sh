#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/microland-nexus}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

if [ -z "${DATABASE_URL:-}" ]; then
  echo "ERROR: DATABASE_URL environment variable is required." >&2
  exit 1
fi

pg_dump "$DATABASE_URL" | gzip > "$BACKUP_DIR/microland_nexus_${TIMESTAMP}.sql.gz"
find "$BACKUP_DIR" -name "microland_nexus_*.sql.gz" -mtime +30 -delete
echo "Backup written: $BACKUP_DIR/microland_nexus_${TIMESTAMP}.sql.gz"
