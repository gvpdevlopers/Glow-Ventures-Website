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

## 4. Watch it

- `GET /api/health` answers `200` with `"database": "connected"` while the API can reach its database, and `503`
  otherwise. Point an uptime monitor at it.
- On a restart or deploy (SIGTERM), the API stops taking new requests, lets open ones finish and closes its
  database connections before it exits (at most 10 seconds).
