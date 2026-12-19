# Glow Hub Phase 4: CTR Monitor

CTR Monitor now opens at `/m/ctr` inside Glow Hub, with hub accounts. The old app keeps working until the move below is done.

## What changed

- **Server.** `server/modules/ctr/` holds the old CTR API: platform accounts, daily tasks, keywords, and the Reddit, Quora, Instagram and BHW checks. It is copied from `CTR Monitor/backend`, with these differences:
  - it signs in with the hub session instead of its own tokens and passwords;
  - its models use their own mongoose instance on `MONGODB_URI_CTR`;
  - its people collection (`users`) is now a copy of the hub people who have CTR access. CTR stores who did what as references to it, so names keep showing. The hub keeps it up to date: the person making each request, and everyone else at most once a minute. People who lose access stay in it, marked inactive, so their past work keeps its name;
  - platform passwords are stored encrypted (see below);
  - the scheduled checks run in a separate worker, not in the API.

  It is mounted at `/api/m/ctr`. Routes keep their old paths without `/api`, so `/api/reddit-accounts` is now `/api/m/ctr/reddit-accounts`.
- **Worker.** `server/workers/ctr.js` (`npm run worker:ctr`) runs:
  - the Reddit, Quora and Instagram checks at 23:00 IST;
  - every minute, a restart of any Apify run that was interrupted.

  Run it with `deploy/hub/glow-hub-ctr-worker.service`. Database leases stop two processes from checking the same platform at once, so a "Verify now" from the screens is safe while the worker runs.
- **Screens.** The old React screens are in `client/src/modules/ctr/app/`. The hub builds them as their own page (`client/hub-apps/ctr.html`) and shows it in a frame, like Relay Desk, so CTR's global styles never touch the hub's. The hub sidebar picks the screen:
  - managers get the old admin screens: overview, Instagram, Reddit and Quora CTR, accounts, Quora archive, daily tasks and keywords;
  - everyone else gets the old employee screens, including My accounts.
- **Removed:** CTR's login page, its Users page, and creating, editing, resetting and deleting employees. These routes now answer "Add people, change access and reset passwords in Glow Hub, under People." The employee lists still work, so the overview can count people.
- **Fixed on the way:**
  - The BHW check routes had no sign-in check in the old app. They now need manage. BHW stays switched off in the screens, as before.
  - The account CSV exports wrote Mongoose internals instead of rows. They now write one row per account.
  - The Quora check stopped the whole server from starting when the Apify settings were missing. It now fails only when a Quora check runs.
  - The old `/admin/bhw/dashboard` route outside `/api` was unused by the screens and is gone.
- **Not moved:** the Selenium BHW worker (`selenium/`, `bhw-local.js`) and the test scripts at the top of the old backend. BHW checks still call that worker at `CTR_BHW_WORKER_URL`, which defaults to `http://localhost:5051`, as before.
- **Packages:** added to the hub server:
  - `apify-client` 2.21.0 and `json2csv` 6.0.0-alpha.2, the versions the old app used;
  - `axios` 1.22.0. The old app's 1.13.2 has many published advisories.

  An npm override pins `basic-ftp` to 6.2.6, which fixes a high-severity advisory in a dependency of `apify-client`. The hub never uses FTP.

## Access levels

| Hub level | In CTR Monitor |
|---|---|
| manage | The old admin: all screens, CTR checks and "Verify now", CSV exports, baselines, deleting accounts |
| edit | The old employee: daily tasks, marks CTR done, adds and edits accounts, sees platform passwords |
| view | Sees the employee screens; can't change anything. Platform passwords are blanked in every response, and exports are refused |

## Platform passwords

The Reddit, Quora, Instagram and BHW logins the team shares are stored encrypted with AES-256-GCM. The fields are `password`, `password1` and `password2`. They are encrypted when saved and decrypted when read, so the screens are unchanged.

- `CTR_ENCRYPTION_KEY` holds the key: 32 random bytes, written as 64 hex characters or as base64. Make one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
- Without the key the module stays offline (503). A wrong key shows empty passwords, never scrambled text.
- **Keep a copy of the key outside the server,** for example in the owner's password manager. Database backups can't be read without it. Changing it later means re-encrypting every account.
- The old app's development-only `devPlatformPasswordEncrypted` field is not copied; it was plain text.

## Settings

- `MONGODB_URI_CTR`: required. Use a new database, not the old app's. The nightly backup picks it up automatically.
- `CTR_ENCRYPTION_KEY`: required (above).
- `APIFY_TOKEN` and `APIFY_QUORA_ACTOR_ID`: move these from the old CTR `.env` to the hub server's `.env`. The API needs them for "Verify now" and baselines, and the worker for the nightly checks. Rotate the Apify token while doing this, as decided for Phase 4.
- `CTR_BHW_WORKER_URL`: optional, only if the Selenium BHW worker is used again.
- The old `JWT_SECRET`, `CORS_ORIGINS` and `APP_ENV` are not used.

## Moving the old data

Passwords for signing in can't be copied. Matched people keep their hub password, and new people get an invite link. Platform passwords are copied and encrypted.

1. Back up the old CTR database. Tell the team to stop using the old app during the move. Make sure no check is running: none at 23:00 IST, and no "Verify now".
2. Propose matches. This reads only, and writes only the map file:
   ```
   MIGRATION_MONGO_URI=<hub core cluster> \
   MIGRATION_CTR_SOURCE_URI=<old CTR cluster> \
   MIGRATION_CTR_URI=<CTR's new cluster> \
   CTR_ENCRYPTION_KEY=<the same key the hub will use> \
   HUB_APP_URL=https://dev.glowventures.org \
   node scripts/importCtr.js --database <core db> --source-database <old db> --ctr-database <new db> --map ./ctr-map.json
   ```
   Old accounts are matched to hub accounts by email, then by login, then by exact name. Clients are never matched. Accounts that are inactive in CTR default to `skip`.
3. The owner reviews `ctr-map.json`:
   - `action` is `match` (with `hubUserId`), `invite` or `skip`;
   - `level` is `view`, `edit` or `manage`. Old admins are proposed at manage, employees at edit.

   Old CTR accounts often have no email. An `invite` needs one, so add `ctrEmail`, or choose match or skip.
4. Run the same command again to print a dry run. It also says how many platform passwords will be encrypted.
5. Add `--apply`. This:
   - adds CTR to matched people, never lowering a level they already have;
   - creates invited staff accounts;
   - copies every collection except the old `users`, with the same indexes;
   - points every reference to an old account at its hub account;
   - encrypts platform passwords;
   - writes the people records;
   - prints the invite links, which are valid for 7 days. Send each one privately.

   Skipped people keep a record with their old name, marked inactive, so their past work still shows who did it. Old sign-in passwords and token versions are never copied. The old database is only read. `--apply` refuses to run if the new database already holds data.
6. Start the worker, then open `/m/ctr` as the owner. Compare the account lists and today's tasks with the old app.
7. Stop the old app's backend: its crons would otherwise run the same checks a second time, against the old database. Redirect the old address in nginx: `return 301 https://dev.glowventures.org/m/ctr;`. Keep the old database.

## Known limits

- People at view level see the lists without the controls that change them: no Mark done or Undo, no Edit, Delete or Capture baseline, no bulk actions or Export, and the status menus are locked. The server also refuses those changes.
- Links inside the frame, such as the overview's platform arrows, change the screen without moving the hub sidebar's highlight.
- The CTR screens' React code keeps some patterns the hub's lint rules flag. Those rules are relaxed for `src/modules/ctr/app/` only, as for Ranking, so the move changes no behaviour.
- The keyword CSV button calls a route the old backend never had, so it fails as it did before.

## Checks

- `npm test` in `server/` covers:
  - `tests/ctr-module.test.js`: encryption, the people copy, levels, and a full flow when `CTR_TEST_MONGO_URI` points at a local throwaway database. It refuses any database that isn't local;
  - `tests/ctr-import.test.js`: matching, map checks, reference rewriting, encryption, and an end-to-end import on local databases.
- `npm run test:ctr` runs the old app's own 68 tests against the moved code. All pass.
- Client: `tests/ctr-navigation.test.mjs` checks which screens each level gets. Lint, all 60 client tests and the build pass. The CTR frame is about 27 KB of gzipped JavaScript.
- The full flow and the import were run on a local test database:
  - passwords were stored as `enc:v1:…` and read back;
  - viewers got blank passwords;
  - the CSV export wrote rows;
  - employee changes were refused with the hub message;
  - daily marks were stored against the hub person;
  - BHW routes needed manage;
  - the import kept skipped people by name, copied indexes, and refused a second run.
- Browser checks with local test accounts:
  - the owner sees the admin screens, and each sidebar item opens its screen with the right header;
  - an editor sees the employee screens, and is sent back from a manager-only screen;
  - an account added by an editor shows its password to that editor, but "-" to a viewer;
  - a viewer's add is refused;
  - the phone layout works;
  - opening the frame page directly sends you to sign in.
- The worker started against the local database and refused to start without `MONGODB_URI_CTR`.
