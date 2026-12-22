# Glow Ventures website and Glow Hub

## Local development

```sh
cd client
npm run dev
```

This starts the website and dashboard **and the API** (`../server`), so Login works straight away:

- `/api` on the dev server is forwarded to the API, like production.
- The API uses `server/.env` (or `ENV_FILE`) and its `PORT` (5000 if unset). It restarts by itself when
  you save a server file, and stops when you stop `npm run dev`. Its logs appear with an `[api]` prefix.
- If the API is already running on that port (for example `nodemon` in `server/`), it is reused.
- If `VITE_API_URL` in `client/.env` points to another machine, nothing is started and that API is used.
- `GLOW_DEV_API=off npm run dev` starts only the website.

Needs `npm install` in both `client/` and `server/`, and the database in `server/.env` reachable.

## Website-only commands

- `npm run dev:public` serves the public website the way it is built for production. Login and the other
  dashboard paths still open the full app, and the API starts as above.
- `npm run preview:public` mirrors production: the built website, the built dashboard behind Login, and the
  API. Build both first: `npm run build:public && npm run build:dashboard`.

## Test logins

```sh
cd server
npm run seed:test-accounts                    # a database on this computer
npm run seed:test-accounts -- --allow-hosted  # the hosted database (local server and dev.glowventures.org)
```

| Role             | Username   | Password   | Opens        |
| ---------------- | ---------- | ---------- | ------------ |
| Admin (owner)    | `admin`    | `admin`    | `/admin`     |
| Employee (staff) | `employee` | `employee` | `/staff`     |
| User (client)    | `user`     | `user`     | `/dashboard` |

Without `--allow-hosted` the script only writes to a database on this computer (`localhost`, `127.0.0.1`
or `::1`). With it, anyone who reaches dev.glowventures.org can sign in as owner with `admin`/`admin`, so
never use it on a database with real client data, and never on production. Running it again
resets the three passwords. A real account that already uses one of these usernames is left alone.
