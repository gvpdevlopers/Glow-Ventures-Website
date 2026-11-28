> Source audit, 26 November 2026. Main checkout: `C:\Users\ADMIN\OneDrive\Desktop\content-dashboard`; HEAD `920c483` at inspection. This documents the current main theme after its reverts, not the separate redesign or earlier green reference images. Application/environment files were not changed. No production database, payment transaction or authenticated browser session was inspected. Implemented means present in source, not proven deployed. Responsive/accessibility observations require browser verification.

# Assets and responsive audit

## Asset inventory

Dimensions are measured from PNG headers/SVG viewBox, not visual quality approval. No literal reference means no filename found in source/index/Vite; computed references may differ. Bytes are exact at audit time.

| Filename | Location | Format | Dimensions | Bytes | Purpose | Usage |
| --- | --- | --- | --- | --- | --- | --- |
| favicon.png | client/public/favicon.png | png | 1254 × 1254 px | 1338237 | Raster icon, PWA glob exclusion | [client/vite.config.js:52](../../client/vite.config.js#L52) |
| icon.png | client/public/icon.png | png | 512 × 512 px | 30777 | App/manifest icon | [client/index.html:5](../../client/index.html#L5); [client/vite.config.js:32](../../client/vite.config.js#L32) |
| icons.svg | client/public/icons.svg | svg | viewBox 0 0 16 17 | 5031 | Available SVG; inspect before reuse | No literal reference found |
| Logo.png | client/public/Logo.png | png | 866 × 288 px | 81581 | Primary brand lockup; reuse | [client/src/layouts/AdminLayout.jsx:150](../../client/src/layouts/AdminLayout.jsx#L150); [client/src/layouts/DashboardLayout.jsx:143](../../client/src/layouts/DashboardLayout.jsx#L143); [client/src/pages/Login.jsx:147](../../client/src/pages/Login.jsx#L147); [client/src/components/public/PublicFooter.jsx:88](../../client/src/components/public/PublicFooter.jsx#L88); [client/src/components/public/PublicHeader.jsx:78](../../client/src/components/public/PublicHeader.jsx#L78) |
| pwa-180x180.png | client/public/pwa-180x180.png | png | 180 × 180 px | 5682 | PWA icon | [client/index.html:6](../../client/index.html#L6) |
| pwa-192x192.png | client/public/pwa-192x192.png | png | 192 × 192 px | 6101 | PWA icon | [client/vite.config.js:26](../../client/vite.config.js#L26) |
| pwa-maskable-512x512.png | client/public/pwa-maskable-512x512.png | png | 512 × 512 px | 17087 | PWA icon | [client/vite.config.js:38](../../client/vite.config.js#L38) |
| small_logo.png | client/public/small_logo.png | png | 2000 × 1200 px | 181265 | Decorative footer mark; reuse as appropriate | [client/src/components/public/PublicFooter.jsx:64](../../client/src/components/public/PublicFooter.jsx#L64) |
| small_logo_wrong.png | client/public/small_logo_wrong.png | png | 1774 × 887 px | 299041 | Old variant; do not substitute | No literal reference found |
| hero.png | client/src/assets/hero.png | png | 343 × 361 px | 13057 | Available illustration; no literal usage found | No literal reference found |
| react.svg | client/src/assets/react.svg | svg | viewBox 0 0 256 228 | 4126 | Scaffold, not brand | No literal reference found |
| vite.svg | client/src/assets/vite.svg | svg | viewBox 0 0 77 47 | 8709 | Scaffold, not brand | No literal reference found |


Reuse actual Logo.png and current small_logo.png where appropriate. Footer watermark uses full-height/half-width image box translated40% right, opacity.045. Internal transparent whitespace affects perceived logo size; CSS size alone is not visual proof. small_logo_wrong.png is not an approved substitute. React/Vite scaffold artwork is not brand identity.

Lucide React supplies mostly16–24px UI icons, smaller badge icons around12px. Preserve stroke/alignment. icon-accent-blue actually maps to slate #64748b. Public graphics include inline SVG/rings/gradients/parallax and motion wrappers, not standalone raster assets. Unmounted components may remain in source. Body requests Inter but no font loading/file exists and public/fonts is empty; rendering can use system fallback.

[client/src/components/public/PublicFooter.jsx:64](../../client/src/components/public/PublicFooter.jsx#L64); [client/src/components/public/PublicHero.jsx:41](../../client/src/components/public/PublicHero.jsx#L41); [client/src/index.css:24](../../client/src/index.css#L24)

## Responsive implementation

Tailwind default sm40rem/640px, md48rem/768px, lg64rem/1024px, xl80rem/1280px,2xl96rem/1536px at16px initial font. Body min-width320px. Arbitrary queries/visualViewport supplement these; page switchpoints vary. This is source evidence, not a passed viewport test.

| Area | Implemented behavior | Browser verification |
| --- | --- | --- |
| Shell | 270px sidebar atlg,80px desktop header; mobile64px header/drawer;20→32→40px gutters | Short-height overflow/fixed overlap/zoom |
| Navigation | Translated sidebar/backdrop and separate public mobile menu | Keyboard/Escape/focus return/containment/scroll lock/touch |
| Lists | Desktop tables/mobile cards or overflow wrappers, wrapping action groups | 320/375/768px and long emails/IDs, hidden duplicate controls |
| Dynamic forms | Collapsing grids/choice cards/repeatable entries and summaries | Long labels/large selections/numeric bounds/mobile keyboard/unsaved edits |
| Order sections | Mobile accordions; desktop expanded at768px;175ms grid motion | Resize state, keyboard and busy/disabled states |
| Modal/select | Native dialog + visualViewport max-height minus32px, sticky footer; portal select flips/clamps | iOS keyboard/nested focus/zoom/clipping/z-index |
| Login | Promotional left hidden belowlg | Short height/landscape/autofill/error state without excess scroll |
| Public | Fluid hero, stacked content, legal prose, reduced-motion paths | Heading wraps/footer crop/decorative overflow/menu and CTA targets |
| PWA | Prompt updates, online operational gate | Actual install/offline/update/reconnect and refund deep link |


Evidence: [client/src/layouts/AdminLayout.jsx:1](../../client/src/layouts/AdminLayout.jsx#L1); [client/src/layouts/DashboardLayout.jsx:1](../../client/src/layouts/DashboardLayout.jsx#L1); [client/src/components/Modal.jsx:1](../../client/src/components/Modal.jsx#L1); [client/src/components/CustomSelect.jsx:1](../../client/src/components/CustomSelect.jsx#L1); [client/src/components/OrderActionSection.jsx:1](../../client/src/components/OrderActionSection.jsx#L1); [client/vite.config.js:1](../../client/vite.config.js#L1)

## Source findings / risks

Not measured browser failures. Priority is recommended follow-up, not a certification.

| Priority | Finding | Evidence/follow-up | Source |
| --- | --- | --- | --- |
| High | Employee order scope | Staff lists are not employee-assignee-filtered; PINs separately scoped. Confirm intended policy. | [server/controllers/orderController.js:3859](../../server/controllers/orderController.js#L3859) |
| Medium | Disabled creation | Create Service entry disabled despite route/API. | [client/src/pages/admin/AdminServices.jsx:309](../../client/src/pages/admin/AdminServices.jsx#L309) |
| Medium | Mobile recent orders | dashboard-action inline-flex may conflict with RecentOrderCard block/card layout; render to confirm. | [client/src/pages/admin/AdminDashboard.jsx:511](../../client/src/pages/admin/AdminDashboard.jsx#L511) |
| Medium | Account menu | Client hover-only versus admin focus-within; keyboard/touch verification. | [client/src/layouts/DashboardLayout.jsx:152](../../client/src/layouts/DashboardLayout.jsx#L152) |
| Medium | Drawer | No explicit focus trap/Escape/inert background established; verify interaction/scroll. | [client/src/layouts/AdminLayout.jsx:1](../../client/src/layouts/AdminLayout.jsx#L1) |
| Medium | Font | Inter requested, not delivered. | [client/src/index.css:24](../../client/src/index.css#L24) |
| Medium | Headings | Layout h1 plus page h1; review semantic hierarchy. | [client/src/layouts/AdminLayout.jsx:364](../../client/src/layouts/AdminLayout.jsx#L364) |
| Medium | Unsaved forms | No general beforeunload/useBlocker guard found; decide whether draft UX suffices. | [client/src/pages/NewOrder.jsx:1](../../client/src/pages/NewOrder.jsx#L1) |
| Medium | Claims | Hard-coded AboutImpact metrics require owner corroboration. | [client/src/components/public/about/AboutImpact.jsx:1](../../client/src/components/public/about/AboutImpact.jsx#L1) |
| Low | Contact anchor | Check repeated contact-form ID/target semantics. | [client/src/pages/Contact.jsx:10](../../client/src/pages/Contact.jsx#L10) |
| Low | Favicon | PNG declared SVG MIME. | [client/index.html:5](../../client/index.html#L5) |
| Low | PWA route | Refund policy absent from inspected fallback allowlist. | [client/vite.config.js:54](../../client/vite.config.js#L54) |
| Low | Motion | transition-all/varied durations; verify all reduced-motion paths. | [client/src/index.css:57](../../client/src/index.css#L57) |
| Low | Contrast | Micro labels/muted/status text need actual surface contrast measurement. | [client/src/components/OrderStatusBadge.jsx:1](../../client/src/components/OrderStatusBadge.jsx#L1) |
| Low | Logo sizing | Some img elements lack intrinsic width/height; inspect reserved space/layout shift. | [client/src/components/public/PublicHeader.jsx:77](../../client/src/components/public/PublicHeader.jsx#L77) |

## Manual checklist (not executed)

1. Safe isolated local/test database and test payment keys, with client/employee/admin accounts. No production transaction for visual testing.
2. Inspect320/375/768/1024/1440px, short landscape and200% zoom: login, drawer, cards/tables, editors, long URLs, footer crop.
3. Keyboard/screen reader: headings, field labels/errors, feedback announcements, account/drawer/select/dialog focus and return; measure text/status/focus contrast and touch targets.
4. Reduced motion: hero/parallax/reveal/loading/modal. Slow/offline/reconnect/update/install flows; policy deep links.
5. Confirm actual catalog/package/coupon data, role/access intentions, live indexes/migrations, provider reconciliation and externally hosted invoice/delivery permissions.
6. Verify deployed parity at https://content.glowventures.org/ and public content at https://glowventures.org/. Available fetch did not establish authenticated hosted UI; not proof of downtime.

No screenshots, performance/contrast scores or live role/payment test results are claimed.
