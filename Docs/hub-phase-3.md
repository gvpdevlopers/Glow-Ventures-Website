# Glow Hub Phase 3: Relay Desk

Relay Desk now opens at `/m/relay` inside Glow Hub, with hub accounts. The old app keeps working until the move below is done.

## What changed

- **Server.** `server/modules/relay/` holds the old Relay API (requests, services, team activity, SMMQuality lookups). It is copied from `mern-relay-desk/backend/src`, with these differences:
  - it signs in with the hub session instead of its own sessions and passwords;
  - its models use their own mongoose instance on `MONGODB_URI_RELAY`;
  - "who can take requests" and "team activity" list hub people who have Relay access.

  It is mounted at `/api/m/relay`.
- **Screens.** The old React screens are in `client/src/modules/relay/`. The hub builds them as their own page (`client/hub-apps/relay.html`) and shows it in a frame. Relay's Tailwind theme (its colours and corner sizes) would otherwise change the hub's own screens. The hub sidebar picks the screen:
  - Requests
  - Services
  - Team activity
  - Team roles
- **Removed:** Relay's login page, sign-out, the Users page and its passwords. People are managed in Glow Hub.
- **New:** a **Team roles** page where managers choose whether each person acts as **Team** or **Senior**. This only changes how their actions are labelled, as in the old app.
- **Packages:** added to the hub client: `@radix-ui/react-dialog`, `@radix-ui/react-label`, `@radix-ui/react-select`, `zustand` and `tw-animate-css`. `npm run typecheck:relay` checks the Relay screens' TypeScript.

## Access levels

| Hub level | In Relay Desk |
|---|---|
| manage | Admin: everything below, plus Services, Team activity and Team roles. Recorded as Senior |
| edit | Works requests: logs, assigns, checks and closes them. Acts as Team or Senior (Team roles page) |
| view | Sees the queue and requests; can't change anything. Not offered as an assignee |

## Settings

- `MONGODB_URI_RELAY`: required. Without it the module stays offline (503), like Ranking. Use a new database, not the old app's.
- `SMMQUALITY_API_KEY`, and optionally `SMMQUALITY_API_URL`: move these from the old Relay `.env` to the hub server's `.env`. They are needed to log requests and refresh order status.
- **SMMQuality webhook:** the new address is `https://<hub>/api/m/relay/webhooks/smmquality`. It only acknowledges, as before. Either update the address at SMMQuality, or have nginx on the old domain proxy `/api/webhooks/smmquality` to it. A 301 is not enough for POSTs.
- `node modules/relay/scripts/import-supplied-services.mjs` (with `MONGODB_URI_RELAY`) adds the supplied service list. Only use it for a fresh start; the import below already copies services.

## Moving the old data

Passwords can't be copied. Matched people keep their hub password, and new people get an invite link.

1. Back up the old Relay database. Tell the team to stop using the old app during the move.
2. Propose matches. This reads only, and writes only the map file:
   ```
   MIGRATION_MONGO_URI=<hub core cluster> \
   MIGRATION_RELAY_SOURCE_URI=<old Relay cluster> \
   MIGRATION_RELAY_URI=<Relay's new cluster> \
   HUB_APP_URL=https://dev.glowventures.org \
   node scripts/importRelay.js --database <core db> --source-database <old db> --relay-database <new db> --map ./relay-map.json
   ```
   Old accounts are matched to hub accounts by email, then by exact name. Clients are never matched, and accounts disabled in Relay default to `skip`.
3. The owner reviews `relay-map.json`:
   - `action` is `match`, `invite` or `skip`;
   - `level` is `view`, `edit` or `manage` (old admins are proposed at manage);
   - `role` is `team` or `senior`.
4. Run the same command again to print a dry run.
5. Add `--apply`. This:
   - adds Relay to matched people, never lowering a level they already have;
   - creates invited staff accounts with their Relay email;
   - copies services and requests, and stores Senior roles;
   - prints the invite links, which are valid for 7 days. Send each one privately.

   Requests point at the hub accounts: `createdBy`, `assignedTo`, and `actorId` in each history entry. History keeps the names recorded at the time. Pending undo steps from the old app are dropped. The old database is only read. `--apply` refuses to run if the new database already holds data.
6. Open `/m/relay` as the owner and compare the queue with the old app.
7. Redirect the old address in nginx: `return 301 https://dev.glowventures.org/m/relay;`. Keep the webhook proxy from Settings, and keep the old database.

## Known limits

- People at view level see requests without the controls that change them: no "New request", no status, note or check controls, no snapshot refresh, and the assignee is shown as text. The server also refuses those changes.
- The screens keep their own light/dark switch inside the frame.

## Checks

- `npm test` in `server/` covers:
  - `tests/relay-module.test.js`: levels, gates, and a full flow when `RELAY_TEST_MONGO_URI` points at a local throwaway database. It refuses any database that isn't local;
  - `tests/relay-import.test.js`: matching, map checks and conversion.
- The full flow was run on a local test database. It covered services, team roles, assignees, status changes with version conflicts, reassigning, undo and team activity. It caught one bug in the team activity route, which is now fixed.
- The import was run end to end on local test databases:
  - 4 old accounts: 2 matched by email, 1 invited, 1 skipped;
  - 2 services and 3 requests copied;
  - a second run was refused.
- Browser checks covered:
  - the admin sees all four screens;
  - a Senior sees only Requests, and is sent back from Services;
  - "Acting as Senior" shows on a Senior's request;
  - status changes are saved with the hub name;
  - a viewer has no "New request" button;
  - the phone layout works;
  - opening the frame page directly sends you to `/m/relay`.
