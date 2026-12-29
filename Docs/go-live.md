# Going live: Glow Hub

The steps to move the hub from test data to real data. Do them in this order.

## 1. Server settings

Set these on the API server. The API checks them when it starts and prints what is missing or weak (it names
the setting, never its value). In production it refuses to start without a database, a `JWT_SECRET`, or a readable
`CLIENT_URL`.

| Setting | Needed for |
|---|---|
| `NODE_ENV=production` | Secure sign-in cookies. Without it the cookie is not marked secure. |
| `MONGODB_URI_CORE` | Accounts, orders, services, packages, coupons, activity log. |
| `JWT_SECRET` | Sign-in. Use a long random value (at least 32 characters, e.g. `openssl rand -hex 32`). Changing it signs everyone out. |
| `CLIENT_URL` | The website address(es), comma separated, e.g. `https://glowventures.org`. |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Online payments, and recovering payments whose browser callback was lost. See `server/SECURITY_SETUP.md`. |
| `MONGODB_URI_RANKING`, `GOOGLE_APPLICATION_CREDENTIALS`, `YOUTUBE_API_KEY` | Ranking. Without its database the module stays offline. |
| `MONGODB_URI_RELAY`, `SMMQUALITY_API_KEY`, `SMMQUALITY_API_URL` | Relay Desk. |
| `MONGODB_URI_CASHBOOK` (optional) | Cash Book. Without it Cash Book uses the core database (`cashbook_*` collections). |
| `MONGODB_URI_CTR`, `CTR_ENCRYPTION_KEY`, `APIFY_TOKEN`, `APIFY_QUORA_ACTOR_ID`, `CTR_BHW_WORKER_URL` | CTR Monitor. The key is 64 hex characters; keep a copy, because stored platform passwords cannot be read without it. |
| `MONGODB_URI_TASKS` | Team Tasks. Without it the module answers "not set up". Then set report schedules under Team Tasks > Schedules & leave. |
| `MONGODB_URI_HR` | HR. Without it the module answers "not set up". The Google Sheet copy of billing responses uses `GOOGLE_APPLICATION_CREDENTIALS`. |

The admin **Modules** screen shows each module's database and how much of its storage is used.

Put a database name in every connection string, between the host and the `?`:
`mongodb+srv://user:pass@cluster.example.net/glow_ranking_dev?retryWrites=true`. Without a name, MongoDB uses one
called `test`, so dev and live data could end up in the same place. Use different names for dev and live, e.g.
`glow_core_dev` and `glow_core`.

Make the CTR key once with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Dev and
live should each have their own.

### On the dev server

1. Open the API's settings file: `/opt/glow-ventures-api/server/.env`. Deploys never overwrite it.
2. Add the module settings from the table, with database names. On 29 Dec 2026, Relay Desk and CTR Monitor were
   not set locally at all (`MONGODB_URI_RELAY`, `MONGODB_URI_CTR`, `CTR_ENCRYPTION_KEY`), so check those names
   exactly.
3. Restart the API: `sudo /usr/local/sbin/deploy-glow-api`.
4. Check: `curl -s https://dev.glowventures.org/api/health`. Then, signed in as an admin, open **Modules**: every
   module should say ready and show its own database (not "shared with core" unless you meant it).

### nginx

Use `deploy/nginx/dashboard-routes.conf` in the site's `server` block (dev.glowventures.org has it since
2026-12-28). Without it, opening or refreshing `/hub`, `/staff` or a module page such as `/m/ctr` shows the
website's "Page not found". `deploy/nginx/security-headers.conf` is the optional set of security headers.

## 2. Remove the test sign-ins

The dev database has three easy sign-ins (`admin`, `employee`, `user`) and six Team Tasks test accounts
(`neha.hr`, `vikram.lead`, `priya.design`, `rohan.seo`, `aman.content`, `kabir.ops`). Take them out before real
data goes in:

```
cd server
npm run seed:test-accounts -- --remove --dry-run    # shows what would change
npm run seed:test-accounts -- --remove
```

It only touches accounts the test script made (e-mail ending in `@local.test`). An account with no orders is
deleted. One that orders point to is switched off instead: it can no longer sign in, its sessions end and its
password becomes random, so order history stays readable. Running it twice is safe.

The test team's tasks, reports and schedules sit in the Team Tasks database (`MONGODB_URI_TASKS`), which this
script does not touch: clear that database before real use.

Then sign in with the real owner account and check **Modules** gives each person the right access.

## 3. Start the workers

The API does not run scheduled checks itself. Run these as their own processes next to it:

```
npm run worker:ranking   # Search Console and YouTube checks
npm run worker:ctr       # CTR Monitor's scheduled checks
```

On the server, run them as systemd services. The unit files are in `deploy/hub/`. They read the same `.env` as
the API (from their working folder).

1. In both files, set `WorkingDirectory` to the API's `server` folder (`/opt/glow-ventures-api/server` on dev),
   and `User` and `Group` to the account the API runs as (`systemctl cat <api service>` shows it).
2. Install and start them:

   ```bash
   sudo cp glow-hub-ranking-worker.service glow-hub-ctr-worker.service /etc/systemd/system/
   sudo systemctl daemon-reload
   sudo systemctl enable --now glow-hub-ranking-worker glow-hub-ctr-worker
   journalctl -u glow-hub-ranking-worker -n 20
   journalctl -u glow-hub-ctr-worker -n 20
   ```

3. If the old Ranking app still runs its own schedulers, stop them (`pm2 stop ranking-dashboard-api`).
4. After a deploy that changes worker code, restart them: `sudo systemctl restart glow-hub-ranking-worker
   glow-hub-ctr-worker`. Add that line to the API's restart script so it happens on every deploy.

## 4. Set up the live site

`.github/workflows/deploy-live.yml` deploys glowventures.org whenever `main` changes (or by hand from the Actions
tab). It uses only its own `LIVE_` settings, so it can never deploy to the dev server by mistake, and it stops at
the first step if one is missing.

1. On the live server, make the API folder (e.g. `/opt/glow-api/server`), its `.env` with the settings from
   step 1 using **live** values, and a restart script like dev's `deploy-glow-api` that runs `npm ci --omit=dev`
   and restarts the API service (and the workers). Allow the deploy user to run it with `sudo -n`.
   - `NODE_ENV=production`
   - a new `JWT_SECRET`, never dev's
   - `CLIENT_URL=https://glowventures.org`
   - live database names (`glow_core`, `glow_ranking`, …)
   - live Razorpay keys and webhook secret, with the webhook pointing at the live address
2. Add `deploy/nginx/dashboard-routes.conf` to the live site's nginx `server` block, then
   `sudo nginx -t && sudo systemctl reload nginx`.
3. On GitHub: **Settings → Environments → New environment → `production`**. Add:

   | Kind | Name | Value |
   |---|---|---|
   | Secret | `LIVE_SSH_KEY` | Private key of a deploy user on the live server |
   | Secret | `LIVE_HOST` | The live server's address |
   | Secret | `LIVE_USER` | That deploy user |
   | Secret | `LIVE_WEB_PATH` | The website folder nginx serves |
   | Secret | `LIVE_RAZORPAY_KEY_ID` | The live Razorpay key id (public part only) |
   | Variable | `LIVE_API_DIR` | The API folder from step 1, without `/server` |
   | Variable | `LIVE_API_RESTART` | The restart command, e.g. `sudo -n /usr/local/sbin/deploy-glow-api-live` |
   | Variable | `LIVE_URL` | `https://glowventures.org` |

   Optionally add yourself under **Required reviewers**, so each live deploy waits for your click.
4. Open a pull request from `development` to `main` and merge it. The workflow builds, copies the files, restarts
   the API and waits for `/api/health` to say the database is connected.

## 5. Watch it

- `GET /api/health` answers `200` with `"database": "connected"` while the API can reach its database, and `503`
  otherwise. Point an uptime monitor at it.
- On a restart or deploy (SIGTERM), the API stops taking new requests, lets open ones finish and closes its
  database connections before it exits (at most 10 seconds).
