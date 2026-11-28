> Source audit, 26 November 2026. Main checkout: `C:\Users\ADMIN\OneDrive\Desktop\content-dashboard`; HEAD `920c483` at inspection. This documents the current main theme after its reverts, not the separate redesign or earlier green reference images. Application/environment files were not changed. No production database, payment transaction or authenticated browser session was inspected. Implemented means present in source, not proven deployed. Responsive/accessibility observations require browser verification.

# Dashboard design reference — primary handoff

## Decision

Retain the main dashboard’s existing identity. Current main HEAD920c483 follows theme reverts: neutral zinc/slate, not earlier forest-green references. This package is source analysis and explicitly labeled recommendations; application files, dependencies, environment and behavior were not changed.

## Exact operational colors

| Role | HEX | RGB |
| --- | --- | --- |
| Primary action | #334155 | 51,65,85 |
| Primary hover | #1e293b | 30,41,59 |
| Secondary text / border / surface | #475569 / #e2e8f0 / #ffffff | 71,85,105 / 226,232,240 / 255,255,255 |
| Page / card | #f7f7f8 / #ffffff | 247,247,248 / 255,255,255 |
| Primary / body / muted text | #18181b / #52525b / #71717a | 24,24,27 / 82,82,91 / 113,113,122 |
| Border | #e5e7eb | 229,231,235 |
| Success / warning / danger / info | #15803d / #a16207 / #dc2626 / #2563eb | 21,128,61 / 161,98,7 / 220,38,38 / 37,99,235 |


There is no authoritative corporate primary/secondary variable pair; primary means dashboard action above. Active nav uses zinc-900/white; canonical Tailwind4 OKLCH may differ from similar CSS hex. Complete palette/alpha/usage/tokens: [01](01-design-system.md).

## Typography and design language

Inter requested, with system/Segoe UI fallback, but not delivered by a font load. Body14–16px, helpers12px, badges11px. Dashboard heading often30px/500→36px; public hero44.8–105.6px clamp/600, shared h2 30/36/48px/700. No global h2=600. Navigation/actions14px/500. Rounded12–32px, soft borders/shadows, restrained motion; verify actual font/rendering.

## Layout and navigation

Desktop sidebar270px, desktop brand/header80px, lg1024 content offset. Mobile64px header/drawer, content top96px; gutters20→32→40px. Public fluid headings/spacious sections/shared header/footer. Native dialogs adapt to visualViewport; tables often switch to mobile cards. Source responsiveness is not a passed browser test.

Client: Dashboard/New Order/Order History plus external advertising platform. Employee: Dashboard/Orders. Admin: Dashboard/Services/Coupons/Packages/Orders/Users/COD Payments/Contact Submissions. No notification inbox, breadcrumbs or desktop collapsed-sidebar mode.

## All roles and pages

| Access | Routes / components |
| --- | --- |
| Public | / Home; /about About; /services Services; /contact Contact; /privacy-policy and /privacy PrivacyPolicy; /terms-conditions and /terms TermsConditions; /refund-cancellation RefundCancellation; /login Login. |
| Authenticated, client-intended | /dashboard Dashboard; /dashboard/new-order NewOrder; /dashboard/orders OrderHistory; /dashboard/orders/:id OrderDetails. ProtectedRoute is not client-role-only. |
| Admin/Employee | /staff EmployeeDashboard; /staff/orders AdminOrders; /staff/orders/:id AdminOrderDetails. |
| Admin | /admin AdminDashboard; /admin/services AdminServices; /admin/services/new AdminCreateService; /admin/services/:id/edit AdminEditService; /admin/coupons AdminCoupons; /admin/packages AdminPackages; /admin/orders AdminOrders; /admin/orders/:id AdminOrderDetails; /admin/users AdminUsers; /admin/users/new AdminCreateUser; /admin/users/:id AdminUserDetails; /admin/cod CodManagement; /admin/contact-submissions AdminContactSubmissions. |
| Fallback | * redirects /. No separate clients/employees/payments/invoices/credits/settings pages. |

30 named routes including policy aliases, wildcard fallback, 26 unique page components. [client/src/App.jsx:1](../../client/src/App.jsx#L1). Page-by-page structure/actions/components: [02](02-page-inventory.md).

## Functional overview and important limits

- Managed login, httpOnly JWT, active/current-role/tokenVersion checks; admin account/password/service-access/month-end controls. No self-registration/email recovery.
- Dynamic services/options/fields/repeatable quantities/pricing; access/public/activity. Creation route/API exists but list buttons disabled.
- Custom/package orders, saved drafts/repeat, server quotes, up to5coupons, method-specific GST, platform credit, idempotent checkout/history.
- Razorpay create/verify/signed webhook/retry; assigned collection PINs for COD/cheque; eligible month-end; method-restricted staff payment edits. No refund operation.
- Multi-item progress/schedules/deliverables/links, external invoice URL, admin notes and client resource access. No binary invoice/file upload.
- Unused platform advertising credits, paise wallet/ledger and eligible checkout/existing-order application/release. No bank payout/top-up.
- Admin packages/coupons/users/services/enquiries and order soft archive/restore. Contact stores enquiries; no email delivery established.
- Employee order list is not assignee-restricted; PIN assignment is separately scoped. Backend permissions/ownership are authoritative.

Workflows, constraints and complete API registry: [03](03-existing-features.md). Architecture/data/environment/deploy: [04](04-technical-architecture.md).

## Reuse

Reuse dashboard-action variants, CustomSelect, native Modal/ConfirmDialog, FormFeedback, ActiveFilters, status/role badges, OrderActionSection, safe OrderResourceAction and Lucide styling. Public Section/SectionHeading/PublicButton/PublicHero/Reveal/Stagger already offer presentation patterns. Keep payment/business components contextual.

Use actual client/public/Logo.png and current small_logo.png footer artwork, plus appropriate icon exports; do not replace with small_logo_wrong.png or scaffold React/Vite assets. Dimensions/usages/issues: [05](05-assets-and-responsive-audit.md).

## Important source map

| Area | Source |
| --- | --- |
| Entry/routes | [client/src/main.jsx:1](../../client/src/main.jsx#L1); [client/src/App.jsx:1](../../client/src/App.jsx#L1) |
| Design | [client/src/index.css:325](../../client/src/index.css#L325); [client/src/styles/dashboard.css:1](../../client/src/styles/dashboard.css#L1) |
| Shells | [client/src/layouts/DashboardLayout.jsx:1](../../client/src/layouts/DashboardLayout.jsx#L1); [client/src/layouts/AdminLayout.jsx:1](../../client/src/layouts/AdminLayout.jsx#L1) |
| Auth | [client/src/context/AuthContext.jsx:1](../../client/src/context/AuthContext.jsx#L1); [server/middleware/auth.js:1](../../server/middleware/auth.js#L1) |
| Order | [client/src/pages/NewOrder.jsx:1](../../client/src/pages/NewOrder.jsx#L1); [server/controllers/orderController.js:1](../../server/controllers/orderController.js#L1) |
| Payment/credit | [server/controllers/paymentController.js:1](../../server/controllers/paymentController.js#L1); [server/controllers/adCreditController.js:1](../../server/controllers/adCreditController.js#L1) |
| Server/model | [server/server.js:1](../../server/server.js#L1); [server/models/Order.js:1](../../server/models/Order.js#L1) |
| Controls | [client/src/components/CustomSelect.jsx:1](../../client/src/components/CustomSelect.jsx#L1); [client/src/components/Modal.jsx:1](../../client/src/components/Modal.jsx#L1) |
| Public brand | [client/src/components/public/PublicFooter.jsx:1](../../client/src/components/public/PublicFooter.jsx#L1); [client/src/components/public/PublicHero.jsx:1](../../client/src/components/public/PublicHero.jsx#L1) |


## Future recommendations and manual gaps

Preserve current colors/logo, confirm/deliver intended font, share proven token/control state sets, and express public content through spacing/type/authentic imagery. Prioritize account/drawer keyboard behavior, contrast/headings, mobile card display, image sizing, favicon/PWA and unsaved forms. Do not introduce a new palette. Proposals are separated in [06](06-public-website-design-guidelines.md).

Manual verification: authenticated desktop/tablet/mobile/short-height/200% zoom; keyboard/screen reader/contrast/reduced motion; current catalog and intended staff access; DB indexes/migrations; Razorpay test-mode reconciliation; production origins/cookies/proxy/SPA/PWA; actual font/logo quality and owner-approved business claims. No screenshots, scores, live DB or payment tests were produced.

## Package index

1. [01-design-system.md](01-design-system.md): exact visual tokens, palette, type/layout/components.
2. [02-page-inventory.md](02-page-inventory.md): all routes, roles and page behavior.
3. [03-existing-features.md](03-existing-features.md): workflows, business rules and endpoints.
4. [04-technical-architecture.md](04-technical-architecture.md): packages/models/auth/build/deploy.
5. [05-assets-and-responsive-audit.md](05-assets-and-responsive-audit.md): dimensions, responsive source evidence and manual checklist.
6. [06-public-website-design-guidelines.md](06-public-website-design-guidelines.md): preserve-theme recommendations.
7. [07-dashboard-design-reference-summary.md](07-dashboard-design-reference-summary.md): primary handoff.
