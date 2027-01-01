# Metrics and business rules register (1 January 2027)

How the hub's main figures and rules are worked out today, read from the code. Nothing here
changes a calculation. Items marked **Owner decision** need a business answer before any change.

## Content figures (server/controllers/hubController.js)

| Figure | Records counted | Date and zone | Exclusions | Where the list is |
| --- | --- | --- | --- | --- |
| Assigned to you | Orders assigned to the signed-in person, not completed or cancelled | None (all time, "now") | Archived | Content overview, attention list |
| To start | Orders with status `pending` not assigned to the signed-in person | None | Archived; your own assigned orders (counted once, under "assigned to you") | Orders `?status=pending` |
| Not assigned | Open orders (`OPEN_ORDER`) with no assignee | None | Archived | Orders `?assigned=none` |
| Overdue | Orders not closed whose due day is before today | Office day start, Asia/Kolkata | Archived; closed orders | Orders `?due=overdue` |
| Cash and cheque to collect | `cod`/`cheque` orders not `paid`/`collected` | None | Archived; cancelled and rejected | COD payments |
| Cleared today | Orders where the signed-in person changed status by hand, or marked a payment, today | Office day, Asia/Kolkata | Changes by others; archive moves | Home |
| Orders (period) | Orders created in the last 7, 30 or 90 days | `createdAt`, Asia/Kolkata days | Archived | Content overview chart |
| Order value (period) | Sum of `amount` of those orders | `createdAt` | Cancelled orders count as 0 | Content overview chart |
| Collected (period) | Sum of `amount` of those orders that are `paid`/`collected` | `createdAt` of the order, **not** the payment date | Unpaid orders | Content overview chart |

The period money figures are an order cohort: orders placed in the period, and how much of that has
been paid. They are not cash received in the period. The Home copy already says this.
**Owner decision:** whether a receipt-date cash report is needed as well (needs a payment-date source).

Different default periods on Home and Content are a presentation choice; both show their period.

## Tax and payment methods (server/config/paymentPricing.js, server/utils/orderPricing.js)

| Payment method | GST added on the subtotal |
| --- | --- |
| Cash (`cod`) | 0% |
| Online (Razorpay) | 18% |
| Cheque with GST | 18% |
| Self cash cheque (direct collection) | 0% |
| Pay on month-end | 18% |

Coupons and ad credit come off the subtotal before GST. The client estimate and the server quote use
the same rates; the server quote is final. **Owner decision:** the accountant should confirm this
treatment. No rate was changed.

## Grid-post pricing (server/utils/gridPostPricing.js)

`social-media-grid-posts` has two modes from its base price: a line of 3 posts at the base price, or a
single post at a third of it. The default is a line. The catalog label now lists each price with its
own unit ("₹2,000 per post · ₹6,000 per line (3 posts)"); `client/tests/grid-pricing.test.mjs` checks
the label and that client estimates equal the server's modes.

## Packages (server/controllers/packageController.js)

Clients see only active packages they are eligible for (`canView`), checked again when an order is
placed. New order loads this list when it opens: with none, it goes straight to services; while
checking it shows a placeholder; if the check fails, services stay available with a Try again.

## Tasks access (server/modules/tasks/rules.js)

| Level | Label in People | Means |
| --- | --- | --- |
| view | Can view | Team member: own tasks (assigned or created) and own reports; updates progress |
| edit | Can edit | Lead: every task and report, assigns anyone, reviews reports |
| manage | Can manage | HR or boss: also schedules, holidays, settings, month-end reviews (not of themselves) |

This is intended behaviour, covered by `server/tests/tasks-module.test.js`. People now shows these
meanings under the Tasks level. **Owner decision:** confirm that ordinary staff should hold Can view,
not Can edit, if leads are meant to be the only ones seeing the whole team.

## Handoff: hub improvements, phases 1–6 (1 January 2027)

### Done
- Prices: grid posts show both units from one pricing mode; client estimate matches the server (test added).
- Packages: fetched before the choice is offered; none skips the choice; loading and failure have their own states.
- Shared controls: white fields and selects, flatter module access editor, standard secondary buttons.
- Client home: first-order catalogue, compact phone greeting, "Needs you" only when something waits; smaller order header.
- Admin and staff home: no repeated support count; odd figures fill the row; one-column pages kept to reading width.
- Cash Book: cash box and team ledger above the period charts; the ledger takes a full row below 1100px.
- Rankings: with no keywords, one "Add keywords" step replaces six empty panels.
- CTR Monitor: no "No change" badge when both periods are zero.
- HR: empty hiring list no longer boxed inside a box. Modules: internal "Phase" label removed.

### Checks (last run)
- Client lint, typecheck:ui, typecheck:relay, build:dashboard: pass. Client unit tests: 73/73.
- Server tests: 292 pass, 0 fail, 5 skipped (opt-in suites).
- Full Playwright suite: 56 passed, 1 skipped, 1 failed (Cash Book 768px overflow); fixed and the layout spec re-run passes.
- Automated axe checks pass for owner, staff and client pages in light and dark. This is not a full WCAG audit.

### Not done / limits
- Staff My Day and Tasks layout: the test staff account has no Tasks grant, so it was not reworked.
- Deliverable previews: need authorized sample files.
- Support inbox and notifications: reviewed, no demonstrated defect, left unchanged.

### Owner decisions still open
1. Confirm GST treatment per payment method (table above).
2. Confirm Tasks Can edit = lead (team-wide) and that ordinary staff hold Can view.
3. Decide whether a receipt-date cash report is needed beside the order-date figures.
4. Supply approved sample deliverables for preview work.
5. Confirm production backup and integration set-up (Modules shows no backup recorded on dev; CTR verification needs its Apify token on the server).
