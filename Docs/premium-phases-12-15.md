# Premium dashboards: phases 12 to 15

Phases 9 to 11 (Docs/premium-phases-9-11.md) finished the shared design system, the details and the
phone-app feel. An outside audit on 2026-12-28 rated the dashboards 7.5/10. It found that home pages show
figures and charts before the work waiting for someone, that order pages are long, and four concrete bugs.
These phases act on the points that were checked against the code. Each phase ends with its checks, a
report, and a commit only when the owner says so.

## Decisions

The owner chose the recommendations on 2026-12-28.

| # | Decision | Phase | Choice |
|---|---|---|---|
| D4 | The big ink band on every home page? | 14 | Compact band on work pages (admin overview, staff home, order lists). The large band stays on Hub home and the client home, with figures capped at about 40px. |
| D5 | Order details in tabs? | 13 | Yes: a short summary always on top, then tabs. Admin: Overview, Deliverables, Payments, Activity. Client: Overview, Deliverables, Messages, Billing. |
| D6 | New order in stages? | 15 | Yes: Choose services, Brief and options, Review and pay, with the total and the pay button always in view. Payment logic does not change. |

Not taken from the audit:
- New motion timings. The 140/200/280/600ms steps from Phase 11 already sit in the suggested ranges.
- "Saving → Saved" beside status changes, which already use Undo. It is used only in long forms that save as you type.

## Phase 12: fixes

Goal: the bugs and small gaps the audit found are gone.

1. **Phone menu and the keyboard.** The closed menu cannot be reached with Tab. While it is open, focus stays inside it, and closing it returns focus to the Menu button.
2. **A module that fails to load says so.** The Home queue shows "Couldn't load Team Tasks" with Try again, so missing data never looks like an empty workload.
3. **Figures fit real amounts.** Band figures are tested with long amounts (₹12,34,567 and more) on desktop and phone, and never touch.
4. **Task board on phones.** Phones open the list by default and the choice is remembered. Each task offers "Move to…" as well as dragging.
5. **Coupon status.** Coupons show Available, Expired, Limit reached or Disabled, not just Active.
6. **Delete is not the main action.** On the order page, Delete and Archive move into a More menu.
7. **Nothing is counted twice.** An order that is both assigned to someone and pending counts once in the queue and the band.

Checks: lint, the brand guard, a keyboard walk through the phone menu, axe, and the hub-wide sweep.

Size: about one session.

## Phase 13: one complete order workflow

Goal: finding, understanding and updating an order feels finished on desktop and phone.

1. A short order summary on top: number, client, service, status, payment, due date, and the next step as
   the main button.
2. Tabs, following D5, with a count on Messages and Deliverables when something waits.
3. The same structure on the client side, with reviews ("Approve these designs") at the top.
4. A short highlight on a row after it saves.

Checks: the order walk on desktop and phone (find, open, change status, add a delivery, send a message),
axe, and layout shift.

Size: about two sessions.

## Phase 14: home pages in priority order

Goal: each home answers "what needs me?" before "how are we doing?".

1. **Admin overview:** compact band, then Needs attention (overdue work, unassigned orders, collections
   due, missing deliveries, each with its owner, its date and one action), then recent work, money and
   analytics.
2. **Staff home:** today's priorities first, then assigned work and reports due. Long task titles stay
   readable on phones.
3. **Client home:** actions that need the client (pay, review, enter PIN), then active orders with their
   next step, recent deliveries, and billing and ad credit.
4. **"Cleared today"** counts actions that were confirmed on the server, not drops in the queue.
5. The compact band from D4.

Checks: each home on desktop and phone with real-length data, axe, layout shift, and the sweep.

Size: about two sessions.

## Phase 15: consistency

Goal: lists and forms work the same way everywhere.

1. **One table pattern**, using Orders as the model: Users, Services, Coupons, Packages and COD share
   filters, sorting, pagination, row density and loading states.
2. **Forms:** clear groups, useful defaults, and each error beside its field.
3. **New order in stages** (D6), with drafts and Order again kept, and the total and the pay button always
   in view.

Checks: an end-to-end order on the test stack (choose, brief, pay with a test method), the sweep, and axe.

Size: about two sessions.
