#!/usr/bin/env bash
# Glow Hub nightly backup: copies every module database to this server and keeps
# the newest $KEEP_DAYS days. Free Atlas clusters include no backups of their own.
#
# Reads database addresses from $ENV_FILE (default /etc/glow-hub/backup.env):
#   MONGODB_URI_CORE=mongodb+srv://...      (or MONGO_URI for older setups)
#   MONGODB_URI_RANKING=...                 (any MONGODB_URI_<KEY> that is set)
#
# Writes $STATUS_FILE, which the admin Modules screen shows as "last backup".
# Needs mongodump (MongoDB Database Tools). See Docs/hub-phase-0.md.
set -euo pipefail
umask 077

ENV_FILE="${ENV_FILE:-/etc/glow-hub/backup.env}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/glow-hub}"
STATUS_FILE="${STATUS_FILE:-/var/lib/glow-hub/backup-status.json}"
KEEP_DAYS="${KEEP_DAYS:-30}"

[ -r "$ENV_FILE" ] || { echo "Cannot read $ENV_FILE" >&2; exit 1; }
command -v mongodump >/dev/null || { echo "mongodump is not installed" >&2; exit 1; }

# Only the database variables are read from the file; nothing else in it runs.
declare -A URIS=()
while IFS='=' read -r name value; do
  case "$name" in
    MONGO_URI) [ -n "${URIS[core]:-}" ] || URIS[core]="$value" ;;
    MONGODB_URI_CORE) URIS[core]="$value" ;;
    MONGODB_URI_*) key="${name#MONGODB_URI_}"; URIS[${key,,}]="$value" ;;
  esac
done < <(grep -E '^(MONGO_URI|MONGODB_URI_[A-Z0-9_]+)=' "$ENV_FILE" | sed -E 's/^([A-Z0-9_]+)=["]?([^"]*)["]?$/\1=\2/')

[ -n "${URIS[core]:-}" ] || { echo "No MONGODB_URI_CORE or MONGO_URI in $ENV_FILE" >&2; exit 1; }

stamp="$(date -u +%Y-%m-%dT%H%M%SZ)"
mkdir -p "$BACKUP_DIR/$stamp" "$(dirname "$STATUS_FILE")"

entries=()
failed=0
declare -A seen=()
for key in "${!URIS[@]}"; do
  uri="${URIS[$key]}"
  # A module that shares the core database is already in the core copy.
  if [ "$key" != "core" ] && [ "$uri" = "${URIS[core]}" ]; then continue; fi
  if [ -n "${seen[$uri]:-}" ]; then continue; fi
  seen[$uri]=1
  file="$BACKUP_DIR/$stamp/$key.archive.gz"
  if mongodump --uri="$uri" --archive="$file" --gzip --quiet; then
    bytes="$(stat -c %s "$file")"
    entries+=("{\"key\":\"$key\",\"ok\":true,\"bytes\":$bytes}")
  else
    failed=1
    rm -f "$file"
    entries+=("{\"key\":\"$key\",\"ok\":false,\"bytes\":null}")
    echo "Backup failed for $key" >&2
  fi
done

finished="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
joined="$(IFS=,; echo "${entries[*]}")"
printf '{"finishedAt":"%s","folder":"%s","databases":[%s]}\n' "$finished" "$stamp" "$joined" > "$STATUS_FILE.tmp"
mv "$STATUS_FILE.tmp" "$STATUS_FILE"

# Remove backup folders older than KEEP_DAYS days.
find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d -mtime +"$KEEP_DAYS" -exec rm -rf {} +

exit "$failed"
