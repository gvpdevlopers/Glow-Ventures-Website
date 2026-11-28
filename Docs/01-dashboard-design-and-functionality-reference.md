# Glow Ventures — Dashboard Reference

## Project Execution Order

Do not start dashboard migration immediately.

The agreed implementation sequence is:

1. Finalize content for every public website page.
2. Finalize and approve the website UI/UX design.
3. Develop and launch the public website.
4. Migrate and integrate the existing Content Dashboard.
5. Plan Task Management, Internal Chat and mobile applications as separate future modules.

Until Phase 4 is explicitly started, use the existing Content Dashboard only as a design and functionality reference. Do not modify or migrate its implementation.

## Goal
Recreate the existing Content Dashboard inside the new Glow Ventures platform. For the initial version, match the current dashboard as closely as possible in UI, navigation, role access, features and business workflows. This is a migration/reuse task, not a dashboard redesign.

## Source project — inspect this codebase first
```text
C:\Users\ADMIN\OneDrive\Desktop\content-dashboard
```
- Audited source revision: `920c483` (26 Nov 2026). Re-check the current working tree before copying; it may have changed since the audit.
- Read the actual source files, components, styles, routes, models, controllers and API services. Do not rely only on this document.
- If the project has moved, update this path to its current absolute path before running Codex.
- Target project: the current Glow Ventures unified-platform repository. Do not create a second/temporary project or clone unless explicitly requested.

## Copy/reuse rules
1. Use the existing dashboard as the source of truth for the initial dashboard experience.
2. Reuse/copy relevant layouts, pages, components, styles, assets, route structure and workflow logic into the target project.
3. Preserve existing functionality and business rules. Do not simplify, redesign, rename or remove working features during the initial migration.
4. Keep Client, Employee and Admin experiences and access boundaries.
5. Reuse `client/public/Logo.png` and `client/public/small_logo.png` where appropriate. Do not use `small_logo_wrong.png`.
6. Inspect source and target before creating files; adapt imports and paths carefully.
7. Do not copy secrets, `.env` values, production database data, build output, `node_modules` or machine-specific configuration.
8. Do not claim a feature works merely because its code was copied. Run checks and report anything not verified.
9. Do not add Task Management or Internal Chat.

## Design reference
Use the current main dashboard theme from the source checkout, not earlier green redesign references:
- Page: `#f7f7f8`; cards: `#ffffff`.
- Primary text: `#18181b`; body: `#52525b`; muted: `#71717a`.
- Border: `#e5e7eb`.
- Primary action: `#334155`; hover: `#1e293b`.
- Secondary action: white surface, `#475569` text, `#e2e8f0` border.
- Status: success `#15803d`, warning `#a16207`, danger `#dc2626`, info `#2563eb`.
- Neutral zinc/slate appearance, restrained shadows, rounded controls and responsive layouts.
- Typography requests `Inter, system-ui`; Inter is not confirmed as loaded. Do not silently introduce another font.
- Desktop sidebar ~270px; desktop header ~80px. Mobile header ~64px with drawer navigation.
- Reuse existing interaction patterns/components: buttons, `CustomSelect`, modal/confirmation dialogs, form feedback, filters, status badges, order action/resource components and Lucide icons.

## Roles and navigation

**Client:** Dashboard, New Order, Order History, existing external advertising-platform link.

**Employee:** Dashboard, Orders.

**Admin:** Dashboard, Services, Coupons, Packages, Orders, Users, COD Payments, Contact Submissions.

Preserve source routes and guards. Backend authorization and ownership checks remain authoritative; do not rely on frontend route hiding alone.

## Existing functionality to preserve
- **Authentication:** managed login (email/username and password), Client/Employee/Admin roles, active-account/session checks, logout/session invalidation, admin account/access management. No self-signup or email password-recovery flow was found.
- **Services:** fixed, per-unit, starting-from and custom pricing; pricing options, quantity limits, dynamic fields, repeatable groups, public visibility, active state and client service-access rules. Server-side pricing and validation remain authoritative.
- **Orders:** custom/package orders, drafts, repeat-order flow, quotes, history, order/item progress, schedules, notes and deliverables. Preserve order snapshots and archive/restore behavior.
- **Payments:** Razorpay create/verify/webhook/retry, COD and cheque collection with employee PIN assignment and client verification, existing payment states/month-end rules, coupons and Meta/Google Ads credit wallet/ledger behavior.
- **Delivery/enquiries:** delivery/resource links and notes; contact submissions stored and managed in admin.

## Known limitations — do not silently change during migration
- Service create controls are disabled in the list UI even though create route/API exist.
- Employee order list is not restricted to assigned orders; PIN access is separately scoped.
- No notification center, breadcrumbs, self-signup or password recovery was found.
- No refund operation or binary invoice upload/storage was found; invoice is currently represented by an external URL/name.
- Automated email delivery for contact submissions was not established by the audit.
- Responsive/accessibility behavior still needs browser verification.

Preserve current behavior first. Track improvements separately for a later phase.

## Important source files to inspect
```text
client/src/main.jsx
client/src/App.jsx
client/src/index.css
client/src/styles/dashboard.css
client/src/layouts/DashboardLayout.jsx
client/src/layouts/AdminLayout.jsx
client/src/context/AuthContext.jsx
client/src/pages/NewOrder.jsx
client/src/components/CustomSelect.jsx
client/src/components/Modal.jsx
server/server.js
server/middleware/auth.js
server/controllers/
server/models/
client/public/Logo.png
client/public/small_logo.png
```

## Codex instructions
Before changing code:
1. Inspect both source Content Dashboard and target Glow Ventures repositories.
2. Summarize their structures and identify direct reuse versus integration work.
3. Propose a file-level migration plan and identify conflicts.
4. Wait for approval before large-scale changes.

During implementation, preserve behavior, document unavoidable adaptations, run available lint/build/tests, and list copied/adapted files and unverified items.
