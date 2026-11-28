> Source audit, 26 November 2026. Main checkout: `C:\Users\ADMIN\OneDrive\Desktop\content-dashboard`; HEAD `920c483` at inspection. This documents the current main theme after its reverts, not the separate redesign or earlier green reference images. Application/environment files were not changed. No production database, payment transaction or authenticated browser session was inspected. Implemented means present in source, not proven deployed. Responsive/accessibility observations require browser verification.

# Existing features and business logic

## Capabilities

Public reads website/catalog/policies and submits enquiries. Client orders/configures/pays/views own work and credits. Employee performs operational order/payment/progress/delivery/invoice-link/credit work and sees assigned PINs; no admin modules, notes, archive or PIN generation. Admin manages accounts/access, services, coupons/packages, all order controls, collection administration and enquiries. Staff order scope is all operational orders, not per-employee assignment. Frontend guard alone is not permission enforcement.

## Authentication

Login accepts email/username/password, checks bcrypt and active account, with database-backed throttling. JWT is stored in httpOnly content_dashboard_session, max-age15days, path/. SameSite defaults lax and is configurable; secure applies in production or SameSite none. Middleware accepts legacy bearer first or cookie, reloads current active user/tokenVersion, and checks allowed Origin for cookie mutations. Roles come from current user data.

AuthContext boots /auth/me and clears legacy localStorage on login. Axios sends credentials; unauthorized handling clears legacy token and session context. Logout increments tokenVersion (all sessions invalidated) and clears cookie/client state. Admin reset/deactivation also invalidates sessions. Managed passwords have six-character minimum and bcrypt hashing. No self-signup, emailed invitation or email recovery flow found.

[client/src/context/AuthContext.jsx:1](../../client/src/context/AuthContext.jsx#L1); [server/middleware/auth.js:1](../../server/middleware/auth.js#L1); [server/utils/authSession.js:1](../../server/utils/authSession.js#L1); [server/controllers/authController.js:1](../../server/controllers/authController.js#L1)

## Service definition and access

Pricing types fixed/per_unit/starting_from/custom; options with quantity bounds; text/textarea/number/select/radio/checkbox/date/url fields, labels/help/placeholders, required/priced flags/options and min/max/step; repeatable groups with item/group requirements; ordering/active/public/group/progress/deliverable settings. Create/edit forms configure these. Backend validates canonical selections/pricing instead of trusting client amount; orders retain configuration snapshots.

Public visibility differs from client availability. Missing legacy client access grants content group; explicit invalid/empty access is not all services. Access by group/selected Service IDs is enforced across catalog/quote/draft/package/checkout. Active status can be toggled; no service-delete endpoint. Create list buttons disabled despite direct creation route/API.

[server/models/Service.js:1](../../server/models/Service.js#L1); [server/controllers/serviceController.js:1](../../server/controllers/serviceController.js#L1); [server/utils/serviceAccess.js:1](../../server/utils/serviceAccess.js#L1); [client/src/pages/admin/AdminServices.jsx:309](../../client/src/pages/admin/AdminServices.jsx#L309)

## Packages, drafts and repeat order

Packages combine service configurations/quantities/defaults with fixed or calculated pricing, optional comparison price, active state and all/selected-client visibility. Eligibility intersects service access. Server package pricing/default helpers remain authoritative. Client selects packages inside NewOrder.

Client-owned drafts store configured services, title/requirements/coupons/package references, active/submitted state and submitted-order link. Load/repeat revalidates current definitions/access, so old prices/options are not guaranteed. NewOrder supports custom/package entry, multiple services, repeated field entries and quantity validation.

[server/controllers/packageController.js:1](../../server/controllers/packageController.js#L1); [server/controllers/draftController.js:1](../../server/controllers/draftController.js#L1); [client/src/pages/NewOrder.jsx:1](../../client/src/pages/NewOrder.jsx#L1)

## Checkout, discounts and tax

Server quote/create recalculates service/package base, eligible coupon discounts, matching-platform ad-credit, taxable subtotal/GST/payable total. Credit covers eligible spend, not unrelated fees. Money rounds to2decimals; wallet uses paise. Method config: online18%, cheque with_gst18%, month_end18%, COD0%, cheque direct_collection0%. These are observed software settings, not tax advice. Month-end requires account permission.

Checkout idempotency keys use16–100 safe characters, per-user request hash/locks and unique submission storage; conflicting reuse fails. Confirmed amount is compared with recalculated total. Snapshots retain price/tax/method/package/coupons.

Coupons uppercase2–40characters, up to5unique codes; all/service/options scopes, percentage/fixed rules, expiry/minimum/global/per-client limits and active state. Sequential eligible remaining-base discount, usage/counter records and unique indexes prevent simplistic repeated full-base discounting. Admin create/toggle/delete/usage inspection is implemented.

[server/controllers/orderController.js:3085](../../server/controllers/orderController.js#L3085); [server/models/Coupon.js:1](../../server/models/Coupon.js#L1); [server/models/CouponUsage.js:1](../../server/models/CouponUsage.js#L1); [server/models/CouponClientUsage.js:1](../../server/models/CouponClientUsage.js#L1)

## Lifecycle and archive

Stored order states: pending, processing, in_progress, on_hold, completed, cancelled. Expected-state checks prevent stale updates; reopening completed work requires confirmation. Status/history retained. Item progress is time_based/quantity_based with pending_start/in_progress/completed, scheduled start/duration and deliverable-derived updates. Startup,60-second timer and related reads activate due scheduled work; booting against production is not read-only.

Admin archive is soft, with order-number/protected-state confirmation and restore/history. It does not cancel payment/fulfillment. Staff/client queries do not promise the admin archive filtering. Scheduled/refunded badge aliases do not create stored order/payment enum states.

[server/models/Order.js:1](../../server/models/Order.js#L1); [server/controllers/orderController.js:4095](../../server/controllers/orderController.js#L4095); [server/controllers/orderArchiveController.js:1](../../server/controllers/orderArchiveController.js#L1); [server/server.js:69](../../server/server.js#L69)

## Payments

Razorpay owner-checked create-order establishes/reuses provider order (INR, paise). Browser verification uses timing-safe HMAC checks and provider order/amount/currency/captured validation. Raw webhook signature verification handles captured/paid events; database locks coordinate retries/reconciliation. Existing online orders can retry. Provider IDs/payment status live on Order, not a standalone general transaction ledger. Staff manual payment-status code also exists with method/state restrictions; provider webhook is not the only possible status writer.

COD/cheque: admin generates6digit PIN assigned to active employee; special retrieval is admin/assigned employee scoped and generic responses hide PIN. Owning client verifies;5failed attempts exhaust it; success consumes PIN and records settlement. Disable/regenerate supported. No automatic PIN-expiry interval established; expired state alone is not TTL proof. Generic status editor cannot settle cash/cheque; settled payments protected. Month-end may be marked paid with history, not collected.

Stored payment states pending/processing/paid/failed/collected. Refunded badge exists but no refund mutation/API or enum. No bank-refund capability should be advertised.

[server/controllers/paymentController.js:1](../../server/controllers/paymentController.js#L1); [server/controllers/codController.js:1](../../server/controllers/codController.js#L1); [server/controllers/orderController.js:4146](../../server/controllers/orderController.js#L4146); [client/src/components/RetryOnlinePayment.jsx:1](../../client/src/components/RetryOnlinePayment.jsx#L1)

## Deliverables and invoices

Item deliverables have keys/names, pending/in_progress/completed, notes and up to20links; server validates HTTP/HTTPS, labels/URLs/notes limits. Per-service and legacy whole-order delivery coexist; progress/manual completion preserves histories/confirmation rules. Client details show saved output/progress and safe resource actions; staff edits. Admin notes are not exposed to employee/client views.

Invoice is external URL plus optional name (up to200characters), link type/timestamp. Empty URL removes reference. No multipart/binary upload/storage/invoice generator found. UploadedAt naming is not upload evidence. Download/open behavior and permissions depend on external host.

[server/controllers/orderController.js:3921](../../server/controllers/orderController.js#L3921); [server/controllers/orderController.js:4467](../../server/controllers/orderController.js#L4467); [client/src/components/ServiceDelivery.jsx:1](../../client/src/components/ServiceDelivery.jsx#L1); [client/src/components/OrderResourceAction.jsx:1](../../client/src/components/OrderResourceAction.jsx#L1)

## Advertising credits

metaAds/googleAds eligible spend is platform-specific. Staff/admin issue unused spend only on paid/collected eligible orders, within budget, with reason; unique order/platform/kind prevents duplicate issuance. Wallet client/platform balance is integer paise; entries record issued/applied/released, order/actor/note. Client ledger pages50.

Checkout applies available matching-platform credit to spend, not unrelated service fees; recalculates GST. Existing-order application requires explicit confirmation and eligibility before provider payment/PIN/invoice/completion or other protected milestones. Unpaid cancellation may release credit transactionally; outstanding online attempts block unsafe release, released orders cannot simply reopen. No withdrawal/top-up/general cash refund.

[server/controllers/adCreditController.js:1](../../server/controllers/adCreditController.js#L1); [server/models/AdCreditWallet.js:1](../../server/models/AdCreditWallet.js#L1); [server/models/AdCreditEntry.js:1](../../server/models/AdCreditEntry.js#L1); [client/src/components/AdCreditWallet.jsx:1](../../client/src/components/AdCreditWallet.jsx#L1)

## Accounts and enquiries

Admin creates/activates/deactivates/resets accounts and controls client service/month-end access. Non-admin hard deletion excludes self/admin; no restore/cascade guarantee. Clients/employees share Users module. Contact POST validates/stores enquiry; admin reads/statuses/deletes. Statuses new/contacted/in_progress/converted/closed. No email/CRM delivery integration established.

[server/controllers/adminUserController.js:1](../../server/controllers/adminUserController.js#L1); [server/controllers/contactSubmissionController.js:1](../../server/controllers/contactSubmissionController.js#L1)

## Complete API registration inventory

Full mounted paths. protect=authenticated; adminOnly=admin; orderStaff=admin/employee. Controllers add ownership/method/access validation. This is registration evidence, not executed request testing.

| Method | Endpoint | Middleware → handler | Source |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | `require("../middleware/loginLimit"), login` | [server/routes/authRoutes.js:13](../../server/routes/authRoutes.js#L13) |
| POST | `/api/auth/logout` | `protect, logout` | [server/routes/authRoutes.js:15](../../server/routes/authRoutes.js#L15) |
| GET | `/api/auth/me` | `protect, getMe` | [server/routes/authRoutes.js:17](../../server/routes/authRoutes.js#L17) |
| GET | `/api/services/admin` | `protect, adminOnly, getAdminServices` | [server/routes/serviceRoutes.js:29](../../server/routes/serviceRoutes.js#L29) |
| GET | `/api/services/public` | `getPublicServices` | [server/routes/serviceRoutes.js:42](../../server/routes/serviceRoutes.js#L42) |
| GET | `/api/services/admin/templates` | `protect, adminOnly, getServiceTemplates` | [server/routes/serviceRoutes.js:46](../../server/routes/serviceRoutes.js#L46) |
| GET | `/api/services/admin/:id` | `protect, adminOnly, getAdminServiceById` | [server/routes/serviceRoutes.js:49](../../server/routes/serviceRoutes.js#L49) |
| POST | `/api/services/admin` | `protect, adminOnly, createService` | [server/routes/serviceRoutes.js:29](../../server/routes/serviceRoutes.js#L29) |
| PATCH | `/api/services/admin/:id` | `protect, adminOnly, updateService` | [server/routes/serviceRoutes.js:49](../../server/routes/serviceRoutes.js#L49) |
| PATCH | `/api/services/admin/:id/toggle` | `protect, adminOnly, toggleServiceStatus` | [server/routes/serviceRoutes.js:70](../../server/routes/serviceRoutes.js#L70) |
| GET | `/api/services` | `protect, getActiveServices` | [server/routes/serviceRoutes.js:83](../../server/routes/serviceRoutes.js#L83) |
| GET | `/api/services/:id` | `protect, getServiceById` | [server/routes/serviceRoutes.js:89](../../server/routes/serviceRoutes.js#L89) |
| DELETE | `/api/orders/admin/:id` | `protect, adminOnly, archiveOrder` | [server/routes/orderRoutes.js:32](../../server/routes/orderRoutes.js#L32) |
| POST | `/api/orders/admin/:id/restore` | `protect, adminOnly, restoreOrder` | [server/routes/orderRoutes.js:33](../../server/routes/orderRoutes.js#L33) |
| GET | `/api/orders/ad-credit` | `protect, adCredit.getMyAdCredit` | [server/routes/orderRoutes.js:35](../../server/routes/orderRoutes.js#L35) |
| GET | `/api/orders/admin/:id/ad-credit` | `protect, adminOnly, adCredit.getOrderAdCredit` | [server/routes/orderRoutes.js:36](../../server/routes/orderRoutes.js#L36) |
| POST | `/api/orders/admin/:id/ad-credit` | `protect, adminOnly, adCredit.issueAdCredit` | [server/routes/orderRoutes.js:36](../../server/routes/orderRoutes.js#L36) |
| GET | `/api/orders/staff/:id/ad-credit` | `protect, orderStaff, adCredit.getOrderAdCredit` | [server/routes/orderRoutes.js:38](../../server/routes/orderRoutes.js#L38) |
| POST | `/api/orders/staff/:id/ad-credit` | `protect, orderStaff, adCredit.issueAdCredit` | [server/routes/orderRoutes.js:38](../../server/routes/orderRoutes.js#L38) |
| POST | `/api/orders/admin/:id/ad-credit/apply` | `protect, adminOnly, adCredit.applyOrderCredit` | [server/routes/orderRoutes.js:40](../../server/routes/orderRoutes.js#L40) |
| POST | `/api/orders/staff/:id/ad-credit/apply` | `protect, orderStaff, adCredit.applyOrderCredit` | [server/routes/orderRoutes.js:41](../../server/routes/orderRoutes.js#L41) |
| GET | `/api/orders/payment-pricing` | `protect, getPaymentPricing` | [server/routes/orderRoutes.js:44](../../server/routes/orderRoutes.js#L44) |
| POST | `/api/orders/coupon-quote` | `protect, getCouponQuote` | [server/routes/orderRoutes.js:50](../../server/routes/orderRoutes.js#L50) |
| POST | `/api/orders/quote` | `protect, getOrderQuote` | [server/routes/orderRoutes.js:56](../../server/routes/orderRoutes.js#L56) |
| GET | `/api/orders/admin` | `protect, adminOnly, getAdminOrders` | [server/routes/orderRoutes.js:70](../../server/routes/orderRoutes.js#L70) |
| GET | `/api/orders/admin/cod` | `protect, adminOnly, getAdminCodOrders` | [server/routes/orderRoutes.js:77](../../server/routes/orderRoutes.js#L77) |
| GET | `/api/orders/admin/:id` | `protect, adminOnly, getAdminOrderById` | [server/routes/orderRoutes.js:32](../../server/routes/orderRoutes.js#L32) |
| PATCH | `/api/orders/admin/:id/items/:itemId/service-progress` | `protect, adminOnly, updateServiceProgress` | [server/routes/orderRoutes.js:91](../../server/routes/orderRoutes.js#L91) |
| PATCH | `/api/orders/admin/:id/status` | `protect, adminOnly, updateOrderStatus` | [server/routes/orderRoutes.js:98](../../server/routes/orderRoutes.js#L98) |
| PATCH | `/api/orders/admin/:id/payment-status` | `protect, adminOnly, updatePaymentStatus` | [server/routes/orderRoutes.js:105](../../server/routes/orderRoutes.js#L105) |
| PATCH | `/api/orders/admin/:id/delivery` | `protect, adminOnly, updateDeliveryLink` | [server/routes/orderRoutes.js:112](../../server/routes/orderRoutes.js#L112) |
| PATCH | `/api/orders/admin/:id/invoice` | `protect, adminOnly, updateInvoice` | [server/routes/orderRoutes.js:119](../../server/routes/orderRoutes.js#L119) |
| PATCH | `/api/orders/admin/:id/notes` | `protect, adminOnly, updateAdminNotes` | [server/routes/orderRoutes.js:126](../../server/routes/orderRoutes.js#L126) |
| GET | `/api/orders/staff` | `protect, orderStaff, getStaffOrders` | [server/routes/orderRoutes.js:141](../../server/routes/orderRoutes.js#L141) |
| GET | `/api/orders/staff/:id` | `protect, orderStaff, getStaffOrderById` | [server/routes/orderRoutes.js:148](../../server/routes/orderRoutes.js#L148) |
| PATCH | `/api/orders/staff/:id/items/:itemId/service-progress` | `protect, orderStaff, updateServiceProgress` | [server/routes/orderRoutes.js:155](../../server/routes/orderRoutes.js#L155) |
| PATCH | `/api/orders/staff/:id/status` | `protect, orderStaff, updateOrderStatus` | [server/routes/orderRoutes.js:162](../../server/routes/orderRoutes.js#L162) |
| PATCH | `/api/orders/staff/:id/payment-status` | `protect, orderStaff, updatePaymentStatus` | [server/routes/orderRoutes.js:169](../../server/routes/orderRoutes.js#L169) |
| PATCH | `/api/orders/staff/:id/delivery` | `protect, orderStaff, updateDeliveryLink` | [server/routes/orderRoutes.js:176](../../server/routes/orderRoutes.js#L176) |
| PATCH | `/api/orders/staff/:id/invoice` | `protect, orderStaff, updateInvoice` | [server/routes/orderRoutes.js:183](../../server/routes/orderRoutes.js#L183) |
| PATCH | `/api/orders/admin/:id/items/:itemId/deliverables/:deliverableKey` | `protect, adminOnly, updateDeliverable` | [server/routes/orderRoutes.js:189](../../server/routes/orderRoutes.js#L189) |
| PATCH | `/api/orders/staff/:id/items/:itemId/deliverables/:deliverableKey` | `protect, orderStaff, updateDeliverable` | [server/routes/orderRoutes.js:190](../../server/routes/orderRoutes.js#L190) |
| PATCH | `/api/orders/admin/:id/items/:itemId/delivery` | `protect, adminOnly, updateServiceDelivery` | [server/routes/orderRoutes.js:191](../../server/routes/orderRoutes.js#L191) |
| PATCH | `/api/orders/staff/:id/items/:itemId/delivery` | `protect, orderStaff, updateServiceDelivery` | [server/routes/orderRoutes.js:192](../../server/routes/orderRoutes.js#L192) |
| GET | `/api/orders` | `protect, getMyOrders` | [server/routes/orderRoutes.js:201](../../server/routes/orderRoutes.js#L201) |
| GET | `/api/orders/latest` | `protect, getLatestMyOrder` | [server/routes/orderRoutes.js:207](../../server/routes/orderRoutes.js#L207) |
| GET | `/api/orders/:id` | `protect, getOrderById` | [server/routes/orderRoutes.js:213](../../server/routes/orderRoutes.js#L213) |
| POST | `/api/orders` | `protect, createOrder` | [server/routes/orderRoutes.js:201](../../server/routes/orderRoutes.js#L201) |
| POST | `/api/payments/razorpay/create-order` | `protect, createRazorpayOrder` | [server/routes/paymentRoutes.js:13](../../server/routes/paymentRoutes.js#L13) |
| POST | `/api/payments/razorpay/verify` | `protect, verifyRazorpayPayment` | [server/routes/paymentRoutes.js:19](../../server/routes/paymentRoutes.js#L19) |
| GET | `/api/cod/employees` | `protect, adminOnly, getPinEmployees` | [server/routes/codRoutes.js:16](../../server/routes/codRoutes.js#L16) |
| GET | `/api/cod/assigned` | `protect, orderStaff, getAssignedPins` | [server/routes/codRoutes.js:17](../../server/routes/codRoutes.js#L17) |
| POST | `/api/cod/disable` | `protect, adminOnly, disableCodPin` | [server/routes/codRoutes.js:18](../../server/routes/codRoutes.js#L18) |
| POST | `/api/cod/generate` | `protect, adminOnly, generateCodPin` | [server/routes/codRoutes.js:21](../../server/routes/codRoutes.js#L21) |
| POST | `/api/cod/verify` | `protect, verifyCodPin` | [server/routes/codRoutes.js:28](../../server/routes/codRoutes.js#L28) |
| POST | `/api/users` | `createAdminUser` | [server/routes/adminUserRoutes.js:23](../../server/routes/adminUserRoutes.js#L23) |
| GET | `/api/users` | `getAdminUsers` | [server/routes/adminUserRoutes.js:23](../../server/routes/adminUserRoutes.js#L23) |
| GET | `/api/users/:id` | `getAdminUserById` | [server/routes/adminUserRoutes.js:29](../../server/routes/adminUserRoutes.js#L29) |
| PATCH | `/api/users/:id/service-access` | `updateServiceAccess` | [server/routes/adminUserRoutes.js:31](../../server/routes/adminUserRoutes.js#L31) |
| PATCH | `/api/users/:id/payment-permissions` | `updateMonthEndPermission` | [server/routes/adminUserRoutes.js:33](../../server/routes/adminUserRoutes.js#L33) |
| PATCH | `/api/users/:id/status` | `updateUserStatus` | [server/routes/adminUserRoutes.js:36](../../server/routes/adminUserRoutes.js#L36) |
| PATCH | `/api/users/:id/password` | `resetAdminUserPassword` | [server/routes/adminUserRoutes.js:39](../../server/routes/adminUserRoutes.js#L39) |
| DELETE | `/api/users/:id` | `deleteAdminUser` | [server/routes/adminUserRoutes.js:29](../../server/routes/adminUserRoutes.js#L29) |
| GET | `/api/users/:id/orders` | `getAdminUserOrders` | [server/routes/adminUserRoutes.js:43](../../server/routes/adminUserRoutes.js#L43) |
| POST | `/api/contact-submissions` | `createContactSubmission` | [server/routes/contactSubmissionRoutes.js:16](../../server/routes/contactSubmissionRoutes.js#L16) |
| GET | `/api/contact-submissions` | `getContactSubmissions` | [server/routes/contactSubmissionRoutes.js:16](../../server/routes/contactSubmissionRoutes.js#L16) |
| GET | `/api/contact-submissions/:id` | `getContactSubmissionById` | [server/routes/contactSubmissionRoutes.js:21](../../server/routes/contactSubmissionRoutes.js#L21) |
| PATCH | `/api/contact-submissions/:id/status` | `updateContactSubmissionStatus` | [server/routes/contactSubmissionRoutes.js:22](../../server/routes/contactSubmissionRoutes.js#L22) |
| DELETE | `/api/contact-submissions/:id` | `deleteContactSubmission` | [server/routes/contactSubmissionRoutes.js:21](../../server/routes/contactSubmissionRoutes.js#L21) |
| POST | `/api/coupons/validate` | `protect, validateCheckoutCoupon` | [server/routes/couponRoutes.js:16](../../server/routes/couponRoutes.js#L16) |
| GET | `/api/coupons/admin` | `listCoupons` | [server/routes/couponRoutes.js:18](../../server/routes/couponRoutes.js#L18) |
| GET | `/api/coupons/admin/targets` | `listCouponTargets` | [server/routes/couponRoutes.js:20](../../server/routes/couponRoutes.js#L20) |
| POST | `/api/coupons/admin` | `createCoupon` | [server/routes/couponRoutes.js:18](../../server/routes/couponRoutes.js#L18) |
| PATCH | `/api/coupons/admin/:id` | `updateCoupon` | [server/routes/couponRoutes.js:22](../../server/routes/couponRoutes.js#L22) |
| DELETE | `/api/coupons/admin/:id` | `deleteCoupon` | [server/routes/couponRoutes.js:22](../../server/routes/couponRoutes.js#L22) |
| GET | `/api/coupons/admin/:id/usages` | `getCouponUsages` | [server/routes/couponRoutes.js:24](../../server/routes/couponRoutes.js#L24) |
| GET | `/api/drafts` | `listDrafts` | [server/routes/draftRoutes.js:23](../../server/routes/draftRoutes.js#L23) |
| POST | `/api/drafts` | `createDraft` | [server/routes/draftRoutes.js:23](../../server/routes/draftRoutes.js#L23) |
| GET | `/api/drafts/:id` | `getDraft` | [server/routes/draftRoutes.js:25](../../server/routes/draftRoutes.js#L25) |
| PATCH | `/api/drafts/:id` | `updateDraft` | [server/routes/draftRoutes.js:25](../../server/routes/draftRoutes.js#L25) |
| DELETE | `/api/drafts/:id` | `deleteDraft` | [server/routes/draftRoutes.js:25](../../server/routes/draftRoutes.js#L25) |
| GET | `/api/packages` | `protect, (req, res, next) => req.user?.role === "client" ? listClientPackages(req, res, next) : res.status(403).json({ success: false, message: "Only clients can browse packages." })` | [server/routes/packageRoutes.js:7](../../server/routes/packageRoutes.js#L7) |
| GET | `/api/packages/admin` | `protect, adminOnly, listAdminPackages` | [server/routes/packageRoutes.js:8](../../server/routes/packageRoutes.js#L8) |
| POST | `/api/packages/admin/eligible-clients` | `protect, adminOnly, eligibleClients` | [server/routes/packageRoutes.js:9](../../server/routes/packageRoutes.js#L9) |
| POST | `/api/packages/admin/preview` | `protect, adminOnly, previewPackage` | [server/routes/packageRoutes.js:10](../../server/routes/packageRoutes.js#L10) |
| POST | `/api/packages/admin` | `protect, adminOnly, createPackage` | [server/routes/packageRoutes.js:8](../../server/routes/packageRoutes.js#L8) |
| PATCH | `/api/packages/admin/:id` | `protect, adminOnly, updatePackage` | [server/routes/packageRoutes.js:12](../../server/routes/packageRoutes.js#L12) |
| DELETE | `/api/packages/admin/:id` | `protect, adminOnly, deletePackage` | [server/routes/packageRoutes.js:12](../../server/routes/packageRoutes.js#L12) |
| GET | `/api/packages/:id` | `protect, (req, res, next) => req.user?.role === "client" ? getClientPackage(req, res, next) : res.status(403).json({ success: false, message: "Only clients can view packages." })` | [server/routes/packageRoutes.js:14](../../server/routes/packageRoutes.js#L14) |
| POST | `/api/payments/razorpay/webhook` | Signed raw-body handler | [server/server.js:39](../../server/server.js#L39) |
| GET | `/api/health` | Public health response | [server/server.js:43](../../server/server.js#L43) |
