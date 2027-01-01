#!/usr/bin/env bash
# Glow Hub nightly backup: copies every module database to this server and keeps
# the newest $KEEP_DAYS days. Free Atlas clusters include no backups of their own.
#
# Reads database addresses from $ENV_FILE (default /etc/glow-hub/backup.env):
#   MONGODB_URI_CORE=mongodb+srv://...      (or MONGO_URI for older setups)
#   MONGODB_URI_RANKING=...                 (any MONGODB_URI_<KEY> that is set)
#
# Off-site copy (optional): with these in the same file, each night's folder is also uploaded to a
# private Backblaze B2 bucket, keeping 30 daily copies and 12 monthly ones there:
#   B2_BUCKET=glowventures-db-backups
#   B2_KEY_ID=...            (an application key limited to that bucket, read and write)
#   B2_APP_KEY=...
#
# Writes $STATUS_FILE, which the admin Modules screen shows as "last backup".
# Needs mongodump (MongoDB Database Tools), and rclone for the off-site copy. See Docs/hub-phase-0.md.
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

# The off-site settings, read the same way: plain values, nothing executed.
B2_BUCKET="" B2_KEY_ID="" B2_APP_KEY=""
while IFS='=' read -r name value; do
  case "$name" in
    B2_BUCKET) B2_BUCKET="$value" ;;
    B2_KEY_ID) B2_KEY_ID="$value" ;;
    B2_APP_KEY) B2_APP_KEY="$value" ;;
  esac
done < <(grep -E '^B2_(BUCKET|KEY_ID|APP_KEY)=' "$ENV_FILE" | sed -E 's/^([A-Z0-9_]+)=["]?([^"]*)["]?$/\1=\2/' || true)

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

# Off-site: upload tonight's folder to B2, once a month also as a monthly copy, then prune.
# The key reaches rclone through its environment only, never the command line or a file.
offsite='null'
if [ -n "$B2_BUCKET" ] && [ -n "$B2_KEY_ID" ] && [ -n "$B2_APP_KEY" ]; then
  if ! command -v rclone >/dev/null; then
    echo "rclone is not installed, so no off-site copy was made" >&2; failed=1
    offsite='{"ok":false,"reason":"rclone missing"}'
  else
    export RCLONE_CONFIG_OFFSITE_TYPE=b2 RCLONE_CONFIG_OFFSITE_ACCOUNT="$B2_KEY_ID" RCLONE_CONFIG_OFFSITE_KEY="$B2_APP_KEY" RCLONE_CONFIG_OFFSITE_HARD_DELETE=true
    remote="offsite:$B2_BUCKET"
    ok=true
    rclone copy --quiet "$BACKUP_DIR/$stamp" "$remote/daily/$stamp" || ok=false
    if [ "$ok" = true ] && [ "$(date -u +%d)" = "01" ]; then
      rclone copy --quiet "$BACKUP_DIR/$stamp" "$remote/monthly/$(date -u +%Y-%m)" || ok=false
    fi
    if [ "$ok" = true ]; then
      rclone delete --quiet --min-age "${KEEP_DAYS}d" "$remote/daily" || true
      rclone delete --quiet --min-age 370d "$remote/monthly" || true
      rclone rmdirs --quiet --leave-root "$remote/daily" 2>/dev/null || true
      rclone rmdirs --quiet --leave-root "$remote/monthly" 2>/dev/null || true
      offsite="{\"ok\":true,\"bucket\":\"$B2_BUCKET\"}"
    else
      echo "Off-site copy to B2 failed" >&2; failed=1
      offsite='{"ok":false,"reason":"upload failed"}'
    fi
    unset RCLONE_CONFIG_OFFSITE_ACCOUNT RCLONE_CONFIG_OFFSITE_KEY
  fi
fi

finished="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
joined="$(IFS=,; echo "${entries[*]}")"
printf '{"finishedAt":"%s","folder":"%s","databases":[%s],"offsite":%s}\n' "$finished" "$stamp" "$joined" "$offsite" > "$STATUS_FILE.tmp"
mv "$STATUS_FILE.tmp" "$STATUS_FILE"

# Remove backup folders older than KEEP_DAYS days.
find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d -mtime +"$KEEP_DAYS" -exec rm -rf {} +

exit "$failed"
