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
| `CTR_SHARED_DB=true` | CTR Monitor and the old CTR app use one database while the old app keeps running (owner's choice, 29 Dec 2026). See "CTR Monitor on the old app's database" below. The key is then not needed. |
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
2. Add the module settings from the table, with database names. `server/.env.example` lists every setting with
   a note on each; copy the names from there. On 29 Dec 2026, Relay Desk and CTR Monitor were
   not set locally at all (`MONGODB_URI_RELAY`, `MONGODB_URI_CTR`, `CTR_ENCRYPTION_KEY`), so check those names
   exactly.
3. Restart the API: `sudo /usr/local/sbin/deploy-glow-api`.
4. Check: `curl -s https://dev.glowventures.org/api/health`. Then, signed in as an admin, open **Modules**: every
   module should say ready and show its own database (not "shared with core" unless you meant it).

### CTR Monitor on the old app's database

The old CTR app keeps running, and the hub reads and writes the same database. People sign in through Glow Hub
only: the hub links each person to their old CTR login (by email, then by username), or makes them a login nobody
can sign in with. It never changes the old logins.

1. In `.env`, set `MONGODB_URI_CTR` to the old CTR app's address and add `CTR_SHARED_DB=true`. The old app's
   data is in the database called `test`, because its address has no name, so leave the address as the old app
   has it.
2. From the API's `server` folder, run `node scripts/checkCtrShared.js`. It only reads. It shows the database and
   its record counts, leftovers from before shared mode, and which old login each person with CTR access will be
   linked to. A line marked `CHECK` matches by username only: make sure it is the same person. If it is not,
   change that person's username or email in Glow Hub first.
3. If it lists leftovers, run `node scripts/checkCtrShared.js --remove-leftovers`. That deletes only the hub's
   copies (no password). The old app's own logins always have one, so it never touches them.
4. Restart the API: `sudo /usr/local/sbin/deploy-glow-api`. Open CTR Monitor in the hub and check that the old
   accounts and checks show.
5. Do not start `glow-hub-ctr-worker`: the old app runs the 23:00 checks. With `CTR_SHARED_DB=true` the worker
   exits on its own if it is started.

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
npm run worker:ctr       # CTR Monitor's scheduled checks (not while CTR_SHARED_DB=true: the old app runs them)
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

glowventures.org runs on the same server as dev. It gets its own copy of the API, its own settings file, its own
port and its own databases, so the two never share data. `.github/workflows/deploy-live.yml` deploys it whenever
`main` changes (or by hand from the Actions tab). It signs in with dev's deploy login, but it only writes to the
live folders below, and it stops at its first step if a live folder is missing or is one of dev's.

The names below are suggestions; use your own if you prefer, and put the same ones in step 4.6.

| | Dev (today) | Live |
|---|---|---|
| API folder | `/opt/glow-ventures-api` | `/opt/glow-ventures-api-live` |
| API port | `5000` | `5001` |
| Website folder | dev's `DEPLOY_PATH` | e.g. `/var/www/glowventures.org` |
| Databases | `glow_*_dev` | `glow_core`, `glow_ranking`, … |

1. **Folders.** Make the API folder and the website folder, owned by the deploy user:

   ```bash
   sudo mkdir -p /opt/glow-ventures-api-live/server /var/www/glowventures.org
   sudo chown -R <deploy user>: /opt/glow-ventures-api-live /var/www/glowventures.org
   ```

2. **Settings.** Create `/opt/glow-ventures-api-live/server/.env` with the settings from step 1, using **live**
   values, readable only by the account the API runs as (`chmod 600`):
   - `PORT=5001` and `NODE_ENV=production`
   - a new `JWT_SECRET` (never dev's) and a new `CTR_ENCRYPTION_KEY`
   - `CLIENT_URL=https://glowventures.org`
   - every `MONGODB_URI_*` with a live database name
   - live Razorpay keys and webhook secret, with the webhook in Razorpay pointing at
     `https://glowventures.org/api/...` (same path as dev's)

3. **API service.** Copy dev's API service (`systemctl cat <dev api service>` shows it) to `glow-api-live.service`
   and change only the folder and the name:

   ```ini
   [Unit]
   Description=Glow Ventures API (live)
   After=network-online.target

   [Service]
   User=<same as dev>
   WorkingDirectory=/opt/glow-ventures-api-live/server
   Environment=NODE_ENV=production
   ExecStart=/usr/bin/node server.js
   Restart=on-failure

   [Install]
   WantedBy=multi-user.target
   ```

4. **Restart script** `/usr/local/sbin/deploy-glow-api-live`, which the deploy runs after copying the files:

   ```bash
   #!/bin/sh
   set -e
   cd /opt/glow-ventures-api-live/server
   sudo -u <api user> npm ci --omit=dev
   systemctl restart glow-api-live glow-live-ranking-worker glow-live-ctr-worker
   ```

   Make it executable, and let the deploy user run it without a password, as with dev's script
   (`sudo visudo -f /etc/sudoers.d/glow-deploy-live`:
   `<deploy user> ALL=(root) NOPASSWD: /usr/local/sbin/deploy-glow-api-live`).

5. **Workers.** Copy the two files from `deploy/hub/` as `glow-live-ranking-worker.service` and
   `glow-live-ctr-worker.service`, with `WorkingDirectory=/opt/glow-ventures-api-live/server` (see step 3 for the
   rest). If dev and live use the same YouTube key, turn dev's schedulers off once live runs
   (`GSC_SCHEDULER_ENABLED=false`, `YOUTUBE_SCHEDULER_ENABLED=false` in dev's `.env`), so they don't share the daily
   limit.

6. **nginx.** Give glowventures.org its own `server` block (and HTTPS certificate, e.g. `sudo certbot --nginx -d
   glowventures.org -d www.glowventures.org`) with `root /var/www/glowventures.org;`, the blocks from
   `deploy/nginx/dashboard-routes.conf`, and the API on the live port:

   ```nginx
   location /api/ {
       proxy_pass http://127.0.0.1:5001;
       proxy_set_header Host $host;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto $scheme;
   }
   ```

   Copy the rest of the `location /api/` block from dev's site so both behave the same. Then
   `sudo nginx -t && sudo systemctl reload nginx`.

7. **Start it once by hand** before the first deploy, to see the settings are right:

   ```bash
   sudo systemctl daemon-reload
   sudo systemctl enable glow-api-live glow-live-ranking-worker glow-live-ctr-worker
   ```

   (They start properly after the first deploy copies the code in.)

8. **GitHub.** **Settings → Environments → New environment → `production`**. The deploy login comes from the
   repository secrets dev already uses (`DEPLOY_SSH_KEY`, `DEPLOY_HOST`, `DEPLOY_USER`). Add only:

   | Kind | Name | Value |
   |---|---|---|
   | Secret | `LIVE_RAZORPAY_KEY_ID` | The live Razorpay key id (the public part) |
   | Variable | `LIVE_WEB_PATH` | `/var/www/glowventures.org` |
   | Variable | `LIVE_API_DIR` | `/opt/glow-ventures-api-live` |
   | Variable | `LIVE_API_RESTART` | `sudo -n /usr/local/sbin/deploy-glow-api-live` |
   | Variable | `LIVE_URL` | `https://glowventures.org` |

   Optionally add yourself under **Required reviewers**, so each live deploy waits for your click.

9. **Go live.** Open a pull request from `development` to `main` and merge it. The workflow builds, copies the
   files, restarts the API and waits for `https://glowventures.org/api/health` to say the database is connected.
   Then add the live databases to the nightly backup (`/etc/glow-hub/backup.env`).

## 5. Watch it

- `GET /api/health` answers `200` with `"database": "connected"` while the API can reach its database, and `503`
  otherwise. Point an uptime monitor at it.
- On a restart or deploy (SIGTERM), the API stops taking new requests, lets open ones finish and closes its
  database connections before it exits (at most 10 seconds).
