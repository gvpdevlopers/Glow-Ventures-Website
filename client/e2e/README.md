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
- seeded accounts `e2e.owner`, `e2e.staff`, `e2e.viewer`, `e2e.client`, `e2e.client2` (a second client) and
  `e2e.outsider` (staff with no modules), the starter services, 30 orders and 3 SMM Support requests;
- the API and the dashboard on free ports.

Setup signs each account in once and tests reuse that session, so a run stays under the API's login
rate limit; only the sign-in and sign-out tests use the login form.

Needs MongoDB installed. On Windows the default install path is used; elsewhere `mongod` on `PATH`,
or set `E2E_MONGOD` to the binary. Tests use the installed Google Chrome; set `E2E_CHANNEL=""` to use
Playwright's own Chromium (`npx playwright install chromium` once).

What is covered: sign-in and sign-out for every role, access limits, every admin page loading without
errors, Ctrl K search (also from inside module frames), the theme switch and frames following it,
order paging, search and status changes reaching the client, a client placing a cash order end to end,
SMM Support's queue and dialog, a Cash Book expense, the date picker, and the phone menu.

Also covered:

- `public-site.spec.mjs`: every public page loads without errors and has one heading, a title and a
  description; every internal link leads to a real page; new-tab links use `noopener`; axe accessibility
  checks (WCAG A/AA); the contact form's checks and a real enquiry reaching the team; the phone menu;
  no sideways scrolling at phone width; text stays visible with reduced motion.
- `dashboard-a11y.spec.mjs`: axe checks on admin, staff and client pages and the module frames, in the
  light and dark themes.
- `api-security.spec.mjs`: black-box API checks. Every private endpoint refuses visitors; each role
  reaches only its areas; clients cannot read each other's orders; login and bodies refuse injection
  and prototype-pollution keys; cookie writes from other sites are refused (CSRF); CORS answers only the
  dashboard; session cookie and response headers; bad IDs and broken JSON get clean 4xx; sign-out and
  deactivation end sessions; the contact form's spam trap and rate limit.
