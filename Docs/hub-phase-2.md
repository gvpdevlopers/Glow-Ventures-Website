# Glow Hub Phase 2: Cash Book

Cash Book now opens at `/m/cashbook` inside Glow Hub, with hub accounts. The old app at cashbook.glowventures.org keeps working until the move below is done.

## What changed

- **Screens.** The Cash Book screens are unchanged. They are built from the old `public/index.html` into `client/public/hub-apps/cashbook.html` and shown in a frame on the hub page (`client/src/modules/cashbook/CashbookModule.jsx`). What was changed in the copy:
  - it signs in with the hub session cookie;
  - its own sign-in, first-time setup, add person, remove person and password screens are hidden;
  - people with view access don't see the buttons that add entries or send chat messages.
- **Server.** `server/modules/cashbook/` serves `/api/m/cashbook`:
  - `GET /me`
  - `POST /write`
  - `GET /stream` (live updates)

  The write rules are the old server's (`rules.js`). Sessions, setup codes and old passwords are gone.
- **Data.** Entries, chat and team titles are stored in the collections `cashbook_txns`, `cashbook_chat` and `cashbook_profiles`. They go in the database named by `MONGODB_URI_CASHBOOK`. Without it, they go in the core database.
- **People.** Everyone with Cash Book access in the hub appears in its Team list.

## Access levels

| Hub level | In Cash Book |
|---|---|
| manage | The Boss: sees and changes every entry, gives cash, erases and restores entries, sets team roles |
| edit | Team member: adds expenses, changes and deletes their own entries, chats |
| view | Sees what a team member sees; can't change anything |

Owners have every module at manage, so they appear as Boss. You add and remove people, reset passwords and choose who the Boss is in Glow Hub (People → module access). The Team screen in Cash Book only sets role titles such as "HR".

## Settings

- `MONGODB_URI_CASHBOOK`: Cash Book's own database. This is optional; without it the core database is used.
- Nginx: `/api/m/cashbook/stream` is a long-lived connection. The API already sends `X-Accel-Buffering: no`. If the hub's `/api/` location sets a short `proxy_read_timeout`, raise it to at least 60s. The server sends a heartbeat every 25 seconds and ends each stream after 10 minutes, and the browser reconnects.

## Moving the old data

Passwords can't be copied. Matched people keep their hub password, and new people get an invite link.

1. On the old server, stop Cash Book (`sudo systemctl stop cashbook`) so nothing changes during the move. Copy `/var/lib/cashbook/data.json` to a private place.
2. Propose matches. This reads only, and writes only the map file:
   ```
   MIGRATION_MONGO_URI=<core cluster> HUB_APP_URL=https://dev.glowventures.org \
   MIGRATION_CASHBOOK_URI=<cashbook cluster> \
   node scripts/importCashbook.js --data ./data.json --database <core db> --cashbook-database <cashbook db> --map ./cashbook-map.json
   ```
   Old logins are matched to hub accounts by username, then by exact name. Clients are never matched.
3. The owner reviews `cashbook-map.json`:
   - `action` is `match` (with `hubUserId`), `invite` (with `newUsername`) or `skip`;
   - `level` is `view`, `edit` or `manage`.

   Check name matches carefully.
4. Run the same command again to print a dry run: who gets access, who is invited, which names change, and which entries have no hub owner.
5. Add `--apply`. This:
   - adds Cash Book to matched people, never lowering a level they already have;
   - creates invited staff accounts;
   - copies entries, chat and titles;
   - prints the invite links, which are valid for 7 days. Send each one privately.

   It refuses to run if Cash Book's collections already hold data.
6. Open `/m/cashbook` as the owner and compare the balances with the old app.
7. Redirect the old address in nginx: `return 301 https://dev.glowventures.org/m/cashbook;`. Keep the old `data.json` and its backups.

Entries keep the person's name as text, as in the old app. When a hub name differs from the old Cash Book name, the import rewrites the entries to the hub name. If someone is renamed in the hub later, their older entries keep the old name.

## Known limits

- The live stream sends all entries to everyone signed in to Cash Book. The screen shows team members only their own entries plus client payments, as the old app did. Hiding other people's entries on the server would change the cash box totals team members see, so this was left as it was.
- Live updates assume one API process. With several, people see others' changes after their next reconnect, which happens within 10 minutes.

## Checks

- `npm test` in `server/` covers:
  - `tests/cashbook-module.test.js`: write rules, access levels, API and stream;
  - `tests/cashbook-import.test.js`: matching, map checks and conversion.
- The import was run end to end on a local test database. It proposed matches, ran a dry run, applied, created one invite, and refused a second run.
- Browser checks covered:
  - the Boss sees every screen;
  - a team member's expense appears live for the Boss;
  - chat works;
  - a viewer has no add buttons;
  - the phone layout works;
  - opening the frame page directly sends you to `/m/cashbook`.
