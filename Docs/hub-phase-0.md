# Glow Hub: Phase 0 (core)

Phase 0 turns the Content Manager into the Glow Hub core: one login, one admin area, and per-person access to modules. No other tool (Ranking, Cash Book, Relay, CTR, Tasks, Email) moves in yet. Those modules are listed as "planned" and cannot be assigned.

## What changed

| Area | Change |
|---|---|
| Roles | Stored roles stay `client`, `employee`, `admin`. Screens call `employee` **Staff**. |
| Owner | A flag on an admin (`isOwner`). Owners open every module, manage admins, and read the activity log. Until the first owner is set, every admin has owner rights so nobody is locked out. |
| Module access | `modules: [{ key, level }]` on staff and admins. Levels: view < edit < manage. Admins always manage Content. Clients have no modules; they keep service access. |
| Older staff | A staff account with no `modules` field keeps Content at edit until the migration fills it in. |
| Invites | An admin can create a one-time link (7 days) instead of typing a password. The link is shown once, to copy and send by WhatsApp or email. |
| Activity log | Account, access and setting changes are recorded with who, what and when. Entries expire after 12 months. |
| Screens | `/hub` (everyone on the team), `/admin/modules` (storage and last backup), `/admin/activity` (owners), `/accept-invite` (public). Hub access panel on each staff or admin profile. |
| Login | Staff without Content access land on `/hub` instead of `/staff`. |

## Settings (server `.env`)

| Variable | Needed | Meaning |
|---|---|---|
| `MONGODB_URI_CORE` | Yes, or `MONGO_URI` | Core database: people, access, activity log and Content. `MONGO_URI` still works. |
| `MONGODB_URI_<KEY>` | Later | A module's own database, for example `MONGODB_URI_RANKING`. One free 512 MB Atlas cluster each. A module without one shares the core database. |
| `HUB_APP_URL` | Recommended | Origin used in invite links, for example `https://dev.glowventures.org`. Falls back to the first `CLIENT_URL`. |
| `HUB_DB_LIMIT_MB` | No | Storage limit shown on the Modules screen. Default 512. |
| `BACKUP_STATUS_FILE` | No | Where the server reads the last backup. Default `/var/lib/glow-hub/backup-status.json`. |

## Rollout order

1. **Back up the live database first** (see Restore below for the command shape).
2. Deploy the server and client. Nothing breaks before the migration: older staff keep Content.
3. Run the migration as a dry run, read the plan, then apply it:

   ```bash
   cd server
   MIGRATION_MONGO_URI="mongodb+srv://..." node scripts/migrateHubAccess.js --database <db-name> --owner <test-account-email-or-username>
   MIGRATION_MONGO_URI="mongodb+srv://..." node scripts/migrateHubAccess.js --database <db-name> --owner <test-account-email-or-username> --apply
   ```

   - It only fills `modules` where it is missing: staff get Content edit, admins get Content manage. Running it again changes nothing.
   - `--owner` must be an active admin. For now this is a test account; move ownership to the real owner later from their profile ("Make owner"), then remove the test account's owner flag.
   - It never reads `.env`; the address is passed on purpose for each run.
4. Log in as the owner, open **Modules** and **Activity log**, and check one staff profile.

## Nightly backups (Hetzner)

Free Atlas clusters have no backups, so the server copies every database each night at 00:30 IST and keeps 30 days.

```bash
# once, as root
apt-get install -y mongodb-database-tools        # provides mongodump / mongorestore
useradd --system --home /opt/glow-hub glowhub
install -d -o glowhub -m 700 /var/backups/glow-hub /var/lib/glow-hub /etc/glow-hub
install -o glowhub -m 600 /dev/null /etc/glow-hub/backup.env   # add MONGODB_URI_CORE=... (and any MONGODB_URI_<KEY>=...)
chmod 750 /opt/glow-hub/deploy/hub/backup-databases.sh
cp /opt/glow-hub/deploy/hub/glow-hub-backup.{service,timer} /etc/systemd/system/
systemctl daemon-reload && systemctl enable --now glow-hub-backup.timer

# test it now
systemctl start glow-hub-backup.service && journalctl -u glow-hub-backup -n 20
```

The server reads `BACKUP_STATUS_FILE`, so the API user must be able to read `/var/lib/glow-hub/backup-status.json` (same user, or give the file a shared group). The Modules screen marks a backup older than two days in amber and a failed one in red.

### Restore

```bash
# restore one database into a scratch database first and check it
mongorestore --uri="mongodb+srv://..." --archive=/var/backups/glow-hub/<stamp>/core.archive.gz --gzip \
  --nsFrom='<db-name>.*' --nsTo='<db-name>_restore.*'
```

Drop `--nsFrom/--nsTo` (and add `--drop`) only when replacing the live database on purpose.

## Email later (free)

Invites are copy-link for now. To send them by email later, use a free SMTP tier (Brevo: 300 emails a day; or Gmail SMTP with an app password for low volume) and send the same link the screen shows today. No screen changes are needed beyond a "Send by email" button.

## Adding a module (Phase 1 onward)

1. Set its `status` to `active` in `server/modules/registry.js` and add `MONGODB_URI_<KEY>`.
2. Build its models on `getModuleConnection("<key>")` from `server/db/connections.js`.
3. Mount its routes: `app.use("/api/m/<key>", protect, requireModule("<key>"), routes)`.
4. Assign people from their profile. It appears on their `/hub` straight away.

## Checks run

- Server `npm test`: 175 tests, 174 pass, 1 skipped (pre-existing). Hub tests: 15.
- Client: lint clean, 52 unit tests pass, `build` and `build:public` pass.
- Screens checked in a browser against a mocked API (no live data).
- Not yet done: a run against a real database (do this on a copy first).
