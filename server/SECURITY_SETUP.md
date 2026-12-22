# Security and payment setup

Existing client, employee and admin routes remain available. These changes add
session revocation, database-backed login throttling, admin-managed collection PINs,
checkout retry protection and captured-payment reconciliation.

## Razorpay webhook

Set `RAZORPAY_WEBHOOK_SECRET` in the server environment to the secret configured
for a Razorpay webhook pointing to:

`https://YOUR_API_HOST/api/payments/razorpay/webhook`

Subscribe to `payment.captured` and `order.paid`. The endpoint validates the raw
request signature and fetches payment details before updating an order. Repeated
events are safe. Keep the webhook secret separate from `RAZORPAY_KEY_SECRET`.
The checkout verification route still works without webhook configuration;
automatic recovery requires the configured webhook. No real credentials are
included in this repository.

The order-details page provides payment retry for existing unpaid online orders.
Payment initialization reuses the original Razorpay order and can reconcile an
already captured payment if the browser's earlier callback was interrupted.

## Database and deployment

Allow Mongoose to create the new `RequestLock` and `RateBucket` collections and
their TTL indexes, plus the sparse unique `Order.submissionKey` index. Existing
orders need no backfill. If automatic index creation is disabled in production,
create these indexes through your normal database deployment process.

Deploy the API before the frontend. Older clients can still create orders; new
clients send an `Idempotency-Key` so repeated submissions reuse the same order.
Use HTTPS in production. HTTPS and localhost retain hashed checkout fingerprints
across reloads; LAN HTTP development retains retry keys in memory only.

Login is limited to 15 requests per identifier and 100 per source IP in a
15-minute fixed window. Buckets live in MongoDB and work across API processes.
The API trusts `X-Forwarded-For` only from the same machine (`trust proxy`
"loopback"), which fits nginx on the API host: set
`proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;` there so each
visitor gets their own limit. Without that header every visitor shares the
proxy's address and the per-IP limit applies to all of them together. For other
layouts set `TRUST_PROXY` (a hop count, subnet list, or `false`).

COD/cheque PINs have no automatic time expiry. They remain active until an admin
disables them, a client successfully uses them, or five incorrect attempts lock them.
Admins can generate a replacement after disabling a PIN or when it is locked.
Previously persisted expired/cancelled PINs are not reactivated. Existing active PINs
also have no time limit. Password resets and deactivation
invalidate all prior sessions; users must sign in again.

Coupon usage remains attached to the created order, including unpaid orders.
Retrying that order does not reserve another coupon use. Automatic expiry or
release of an abandoned order's coupon is deliberately not introduced: payment
may still complete, and releasing it requires a coordinated cancellation policy.

Only the owning client can verify a COD/cheque PIN. Admins manage PINs and
assigned employees view them; neither role can verify. Successful verification
atomically records Paid, consumes the PIN and records the client/time. Manual
COD/cheque completion cannot bypass this transition. See
[the current PIN workflow](../docs/CLIENT_ONLY_PAYMENT_PIN_WORKFLOW.md).

## Checks

Run `npm test` in `server` and `npm run build` in `client`. The regression tests
use mocks and a disposable loopback-only MongoDB fixture; they never modify live accounts or charge money.
Before deployment, exercise checkout, payment retry and signed webhook delivery
against a staging database and Razorpay test mode.

## Request hardening (December 2026)

- API responses carry `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy:
  no-referrer` and `Cache-Control: no-store`; `X-Powered-By` is off.
- Request bodies and query strings containing MongoDB operator keys (`$gt`,
  `$where`, ...) or `__proto__`/`constructor`/`prototype` are refused with 400,
  in the core API and every module router.
- Malformed IDs in URLs get 400 instead of a server error; unknown `/api`
  paths get a JSON 404; unexpected errors never include stack traces.
- Session tokens are verified as HS256 only.
- Passwords an admin sets follow the invite rule: 8 to 72 bytes.
- The public contact form is limited to 8 enquiries an hour per address and
  has a hidden field that silently drops bot submissions.
- Page headers for nginx (including a report-only Content Security Policy) are
  in `deploy/nginx/security-headers.conf`; they are not applied automatically.
- `client/e2e/api-security.spec.mjs` checks all of this from outside, with
  every role, against a disposable local stack.
