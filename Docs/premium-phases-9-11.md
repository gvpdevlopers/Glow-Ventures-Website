# Premium dashboards: phases 9 to 11

Phases 0 to 8 gave the hub its Ink and tint look (commits dec9adc to f12c679). The review on 2026-12-28 rated the
dashboards 7.5/10: the redesigned screens reach about 8.5, and the older module screens underneath hold the rest
back. These three phases close that gap. Each phase ends with its checks, a report, and a commit only when the
owner says so.

## Decisions needed before or during the work

| # | Decision | Needed for | Recommendation |
|---|---|---|---|
| D1 | Merge the Processing and In progress order statuses? | Phase 10, client status line | Merge: clients see one line, such as "In progress, payment received". |
| D2 | Ranking's trend chart shows four markets. Draw them in ink with labels at the line ends, or give each market a muted tint? | Phase 10, chart | Ink and grey lines with end labels, plus the module tint for the selected market only. |
| D3 | Instant saves (the screen changes at once and saves in the background, with Undo) on status changes and Mark done? | Phase 11 | Yes, but never for money: payments and Cash Book entries keep asking first. |

The owner chose the recommendations for D1, D2 and D3 (2026-12-28). D1 changes only what clients see: the stored statuses stay as they are, and staff still see both. D3: status changes and Mark done save at once with Undo; payments, refunds and Cash Book entries keep asking first.

## Phase 9: one design system

Goal: every screen is built from the same parts, sizes and colours, so the whole hub reads as one product.

1. **Type scale.** Add five text sizes to `styles/hub-tokens.css` (shared by the hub and the framed modules) and use only those:

   | Size | Token | Use |
   |---|---|---|
   | 12px | `--type-label` | Small labels only |
   | 13px | `--type-meta` | Secondary text |
   | 14px | `--type-body` | Body |
   | 16px | `--type-lead` | Emphasis |
   | 20px and up | `--type-title`, `--type-heading`, `--type-figure` | Headings, using the display font |

   About 460 places now set 11–13px body text by hand.
2. **Ranking (19 screens, 125 KB of its own CSS in 14 files).** Rebuild page by page on the shared parts in
   `components/dash`:
   - **Shared parts:** header, figures, panels, tables, segmented control, selects, date field, pagination and the shared dialog.
   - **Order:** Overview, Ranking tracker, Keywords, Analytics, Tracking history, Automation, Import and export, then the Search Console and YouTube pages.
   - **Clean-up:** delete each page's old CSS when that page moves. This also removes Ranking's green-tinted shadows, its eight different corner radii and its green focus glow.
3. **CTR Monitor (28 screens, 65 KB of CSS in 3 files).** Do the same:
   - **Shared look:** CTR's figures, tables, forms and dialogs take the shared look. The frame can import the same parts, as it already does for the date field.
   - **What stays:** only what the frame itself needs.
   - **Type sizes:** the 25 hand-set font sizes become the five-step scale.
4. **Admin pages (12 screens).** Tailwind does not know the hub's colour tokens yet (pages now write
   `text-[var(--color-text-primary)]`).
   - First, register the tokens in a Tailwind `@theme inline` block, so classes such as `text-text-muted`, `bg-surface` and `border-border` exist.
   - Then replace the 371 hard-coded colour classes (such as `text-zinc-500`) with them.
   - No visual change in light mode. Dark mode then comes from the tokens instead of the palette flip.
5. **Guard.** Extend `tests/brand-guard.test.mjs`. Redesigned files may not use raw palette colour classes,
   hand-set font sizes or their own shadows. A file joins the guard when it is moved.

Checks:
- Lint and the brand guard.
- Before-and-after screenshots of every moved page in light, dark and phone.
- An accessibility scan (axe) on the moved pages.
- The detector's count for Ranking, CTR and admin, which should fall by most of the 1,000 flags they hold today.

Size: the largest phase, about three working sessions. Ranking first, then CTR, then admin.

## Phase 10: the details

Goal: the small things that make it feel finished.

1. **Ranking's chart.**
   - Redraw it like the Home chart: lines and labels at the line ends, following D2.
   - The axis gets round steps (1, 10, 20, 30, 40).
   - The legend lists only the markets that have data.
2. **Sentence case everywhere:**
   - "Payment Done" becomes "Payment done".
   - "All Statuses" and "All Payments" become "All statuses" and "All payments".
   - "Ranking Tracker", "Tracking History" and "Import / Export" become "Ranking tracker", "Tracking history" and "Import and export".
   - Check every other label, button and badge in each module.
3. **One status line for clients.** Replace the two badges ("Pending" next to "Payment done") with one sentence
   about where the order is. This follows D1.
4. **One "not set up / error / empty" state.**
   - A shared component that says what happened, who can fix it and what to do next, with a button where there is one.
   - Every module and frame uses it, including CTR's current "not set up" line.
5. **Page widths.**
   - Reading and form pages: 1,100px.
   - Data pages: 1,400px.
   - Team Tasks' My day and Settings move to the shared rule.
6. **Tab row.** When a module's tabs don't fit, show a soft fade and scroll buttons at the edges, and keep the current
   tab in view. This is in `styles/hub-shell.css` (`.hub-pagetabs`). Today CTR's row is cut off at the left.
7. **Frame seams.** Relay and Cash Book report their screen to the hub, as CTR does, so a link clicked inside the
   frame also moves the hub's highlight and address.
8. **Loading placeholders.** Each page's placeholder matches its final layout, so nothing jumps when the data arrives.

Checks:
- Lint and the brand guard.
- A screenshot sweep.
- Each state shown once on the test stack (not set up, error, empty).
- An accessibility scan (axe).

Size: about two sessions.

## Phase 11: phone-app feel and motion

Goal: on the phone it feels like an app; on desktop it feels quick and solid.

1. **Row to page.** Opening an order, a task or a user moves the row into the page header (View Transitions, with a
   plain fade where a browser lacks it).
2. **Bottom sheets you can drag.** On the phone, filters, row menus and New task open as sheets that follow the
   finger and close when dragged down.
3. **Instant saves with Undo** on status changes and Mark done, following D3. If the save fails, the change goes
   back and says why.
4. **Preload on intent.** Hovering or touching a link loads that page's code and first data, so it opens finished.
5. **Durations follow the action:**
   - Taps: 140ms.
   - Sheets and pages: 200–280ms.
   - Bars: 600ms.
   
   Reduced motion turns all of it off.

Checks:
- Lint and the brand guard.
- Phone audit (touch sizes, zoom, overflow).
- Reduced-motion check.
- A speed reading on Home and Orders: first paint, and the delay after a tap.
- Then the Phase 8 quality check again across every screen.

Size: about two sessions.

## Not in these phases

- New features.
- Changes to the public website.
- HTTP/2 on the server.
- Anything that needs the module database settings on dev. Those screens are checked on the disposable test stack
  until the settings are in.
