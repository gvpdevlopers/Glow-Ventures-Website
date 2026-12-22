# Browser end-to-end tests

```sh
cd client
npm run test:e2e                 # all tests, desktop and phone
npx playwright test orders       # one file
npx playwright show-report e2e-report
```

Each run starts a **disposable stack** (`server/scripts/e2eStack.js`) and removes it at the end:

- its own MongoDB in a temporary folder, on a free port (never a configured database);
- an empty settings file instead of `server/.env`, and every database, payment and API-key setting cleared;
- seeded accounts `e2e.owner`, `e2e.staff`, `e2e.viewer`, `e2e.client`, the starter services, 30 orders and 3 Relay requests;
- the API and the dashboard on free ports.

Needs MongoDB installed. On Windows the default install path is used; elsewhere `mongod` on `PATH`,
or set `E2E_MONGOD` to the binary. Tests use the installed Google Chrome; set `E2E_CHANNEL=""` to use
Playwright's own Chromium (`npx playwright install chromium` once).

What is covered: sign-in and sign-out for every role, access limits, every admin page loading without
errors, Ctrl K search (also from inside module frames), the theme switch and frames following it,
order paging, search and status changes reaching the client, a client placing a cash order end to end,
Relay Desk's queue and dialog, a Cash Book expense, the date picker, and the phone menu.
