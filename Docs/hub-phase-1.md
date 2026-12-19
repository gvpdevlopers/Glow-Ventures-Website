# Glow Hub: Phase 1 (Ranking)

Ranking now runs inside Glow Hub at `/m/ranking`, behind the hub login. It keeps its own database: point the hub at the Ranking Atlas database it already uses, so no data is copied or converted.

## What changed

| Area | Change |
|---|---|
| Code | The Ranking server lives in `server/modules/ranking/`, and its screens in `client/src/modules/ranking/`. Behaviour is unchanged. |
| Database | Ranking's models use their own Mongoose instance, connected to `MONGODB_URI_RANKING`. They never touch the core database. |
| Login | The old app had no login and relied on Nginx basic auth and an IP allowlist. Every Ranking request now needs a hub login and Ranking access. |
| Schedules | The Search Console (09:15 IST) and YouTube (10:00 IST) checks run in a separate worker process, `server/workers/ranking.mjs`, not in the API. "Run now" buttons still run straight away. |
| Screens | Ranking appears as its own section in the hub sidebar. The header shows "Ranking · page name". |
| Styles | Ranking's CSS is scoped under `.ranking-module`, so it cannot change other hub screens. |

## Who can do what

| Level | Can |
|---|---|
| View | Open every Ranking screen, read history and analytics, export CSV. |
| Edit | Also enter and paste positions, add and edit keywords, and press "Run now". |
| Manage | Also change Automation and Search Console settings, test the connection, and import workbooks. |

Owners have Manage. Assign people from their profile under **Glow Hub access → Ranking**.

## Settings (server `.env`)

Move these from the old Ranking `server/.env` into the hub's `server/.env`:

| Variable | Meaning |
|---|---|
| `MONGODB_URI_RANKING` | The Ranking database. Use the **same** value as the old app's `MONGODB_URI`. |
| `GOOGLE_APPLICATION_CREDENTIALS` | Path to the Search Console service-account JSON. Keep it outside the repo, readable only by `glowhub`. |
| `YOUTUBE_API_KEY` | YouTube Data API v3 key. |
| `YOUTUBE_DAILY_SEARCH_LIMIT` | Optional, default 100. |
| `GSC_SCHEDULER_ENABLED`, `YOUTUBE_SCHEDULER_ENABLED` | Optional. Set to `false` to pause a scheduler. |

The old app's `PORT`, `HOST` and `CLIENT_ORIGIN` are not used.

## Rollout order

1. **Back up the Ranking database** (the nightly backup covers it once `MONGODB_URI_RANKING` is in `/etc/glow-hub/backup.env`).
2. Deploy the hub with the settings above and run `npm ci` in `server/` and `client/`. The Ranking packages are new dependencies.
3. **Stop the old Ranking app's schedulers.** Either stop its PM2 process (`pm2 stop ranking-dashboard-api`) or set both `*_SCHEDULER_ENABLED=false` there. Database locks prevent double runs, but one scheduler is simpler.
4. Install and start the worker:

   ```bash
   cp /opt/glow-hub/deploy/hub/glow-hub-ranking-worker.service /etc/systemd/system/
   systemctl daemon-reload && systemctl enable --now glow-hub-ranking-worker
   journalctl -u glow-hub-ranking-worker -n 20     # expect "schedulers started"
   ```

5. Give people Ranking access from their profiles. Check one person with View and one with Edit.
6. Redirect the old Ranking address to the hub, for example in its Nginx server block:

   ```nginx
   return 301 https://dev.glowventures.org/m/ranking$request_uri;
   ```

   Old paths map one to one (`/keywords` → `/m/ranking/keywords`).

## Checks

- Server `npm test`: 179 tests, 178 pass, 1 skipped (pre-existing). This includes 4 new Ranking access tests.
- `npm run test:ranking`: Ranking's unit tests pass.
- `npm run test:ranking:db`: Ranking's 11 database tests need a throwaway MongoDB on `127.0.0.1:27029`. All 11 pass. Two of them (`automation` and `overviewLeaders`) failed in the original Ranking repo too: they still assumed the old rank depth. They were updated on 19 Dec 2026; the app code did not change.
- Client: lint clean, 58 unit tests pass, `build` and `build:public` pass.
- In a browser against a local database: owner, View-only and Content-only staff were checked. Overview, Tracker, Keywords, Analytics, Automation, a keyword write and mobile all work.

## Not moved

- The old app's Nginx basic-auth and IP allowlist are no longer needed for Ranking once the redirect is in place.
- The original Ranking repo is left untouched as a fallback until the hub version is confirmed on dev.
