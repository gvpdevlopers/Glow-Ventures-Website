> Source audit, 26 November 2026. Main checkout: `C:\Users\ADMIN\OneDrive\Desktop\content-dashboard`; HEAD `920c483` at inspection. This documents the current main theme after its reverts, not the separate redesign or earlier green reference images. Application/environment files were not changed. No production database, payment transaction or authenticated browser session was inspected. Implemented means present in source, not proven deployed. Responsive/accessibility observations require browser verification.

# Existing design system

## Visual identity and operational palette

The current interface is neutral zinc/slate: pale gray page, white surfaces, dark text/navigation, slate primary actions, restrained shadows and rounded controls. No authoritative corporate primary/secondary token pair exists. “Primary” below describes action styling, not an invented brand specification.

| Role / category | Exact HEX | RGB | Usage evidence |
| --- | --- | --- | --- |
| Primary action | #334155 | 51,65,85 | [client/src/styles/dashboard.css:83](../../client/src/styles/dashboard.css#L83) |
| Primary hover | #1e293b | 30,41,59 | [client/src/styles/dashboard.css:83](../../client/src/styles/dashboard.css#L83) |
| Secondary action text / border / fill | #475569 / #e2e8f0 / #ffffff | 71,85,105 / 226,232,240 / 255,255,255 | [client/src/styles/dashboard.css:98](../../client/src/styles/dashboard.css#L98) |
| Main page surface | #f7f7f8 | 247,247,248 | [client/src/index.css:21](../../client/src/index.css#L21) |
| Card / soft / muted / hover surfaces | #ffffff / #fafafa / #f4f4f5 / #f8f8f8 | 255,255,255 / 250,250,250 / 244,244,245 / 248,248,248 | [client/src/index.css:325](../../client/src/index.css#L325) |
| Primary / secondary text | #18181b / #3f3f46 | 24,24,27 / 63,63,70 | [client/src/index.css:336](../../client/src/index.css#L336) |
| Body / muted / subtle text | #52525b / #71717a / #a1a1aa | 82,82,91 / 113,113,122 / 161,161,170 | [client/src/index.css:338](../../client/src/index.css#L338) |
| Borders: standard / soft / strong | #e5e7eb / #ededee / #d4d4d8 | 229,231,235 / 237,237,238 / 212,212,216 | [client/src/index.css:332](../../client/src/index.css#L332) |
| Success foreground / surface / border | #15803d / #f0fdf4 / #bbf7d0 | 21,128,61 / 240,253,244 / 187,247,208 | [client/src/index.css:342](../../client/src/index.css#L342) |
| Warning foreground / surface / border | #a16207 / #fefce8 / #fde68a | 161,98,7 / 254,252,232 / 253,230,138 | [client/src/index.css:346](../../client/src/index.css#L346) |
| Danger foreground / surface / border | #dc2626 / #fef2f2 / #fecaca | 220,38,38 / 254,242,242 / 254,202,202 | [client/src/index.css:350](../../client/src/index.css#L350) |
| Info foreground / surface / border | #2563eb / #eff6ff / #bfdbfe | 37,99,235 / 239,246,255 / 191,219,254 | [client/src/index.css:354](../../client/src/index.css#L354) |
| Public hero surface | #f7f7f5 | 247,247,245 | [client/src/components/public/PublicHero.jsx:32](../../client/src/components/public/PublicHero.jsx#L32) |
| Local custom / package accents | #3b82f6 / #7c3aed | 59,130,246 / 124,58,237 | [client/src/styles/dashboard.css:204](../../client/src/styles/dashboard.css#L204) |

Sidebar/header are white with zinc borders. Active navigation uses zinc-900 and white; exact Tailwind canonical values follow below. Inputs use white/zinc surfaces, #18181b text and #a1a1aa placeholders. CSS hex tokens and similar Tailwind v4 colors are not automatically identical. These are existing choices; do not substitute the previous green reference palette.

## Typography

Body requests `Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`. No font-face/import or font file was found; public/fonts is empty. Actual Inter delivery is unverified and system fallback can change rendering. Form elements inherit font. There is no global h1/h2=600 rule.

| Use | Actual size / weight / line-height / tracking | Source |
| --- | --- | --- |
| Dashboard page headings | Often text-3xl 30px/36px, sm:text-4xl 36px/40px; font-medium500 | [client/src/pages/admin/AdminDashboard.jsx:219](../../client/src/pages/admin/AdminDashboard.jsx#L219) |
| Shell title | text-lg18px/28px; medium500 | [client/src/layouts/AdminLayout.jsx:364](../../client/src/layouts/AdminLayout.jsx#L364) |
| Public hero h1 | clamp(2.8rem,7vw,6.6rem), 44.8–105.6px at16px root;600; .94 line-height; -.075em tracking | [client/src/components/public/PublicHero.jsx:110](../../client/src/components/public/PublicHero.jsx#L110) |
| Shared public h2 | 30px, sm36px, lg48px;700; -.035em tracking | [client/src/components/public/SectionHeading.jsx:25](../../client/src/components/public/SectionHeading.jsx#L25) |
| Body | 14px/20px and16px/24px; normal400; public descriptions often28/32px line-height | [client/src/index.css:24](../../client/src/index.css#L24) |
| Navigation/actions | 14px/20px, typically500; compact action12px/16px | [client/src/styles/dashboard.css:34](../../client/src/styles/dashboard.css#L34) |
| Small labels/tables/badges | 12px labels/metadata;14px table body;10–11px micro/badges; weights500–700 by component | [client/src/components/OrderStatusBadge.jsx:1](../../client/src/components/OrderStatusBadge.jsx#L1) |
| Public eyebrow | 10px, sm12px;600; uppercase; .24em tracking | [client/src/components/public/PublicHero.jsx:91](../../client/src/components/public/PublicHero.jsx#L91) |

Tailwind weights: normal400, medium500, semibold600, bold700. Large service/NewOrder forms use local helpers rather than an enforced type primitive. All utility expressions are inventoried below.

## Layout, spacing and surfaces

Desktop sidebar270px, desktop brand/header80px; content offset starts at lg1024. Mobile header64px; main top padding96px avoids it. Main gutters20px→lg32px→xl40px; desktop top32px and bottom40px. Public tokens max-width1400px/content1280px, section7rem; individual sections override. Tailwind spacing unit .25rem, conventionally4px. Common card padding20/24/28/32px, gaps12/16/24px, radii12/16/20/22/24/28/32px and pills coexist. Grids vary by page. No desktop collapsed-sidebar mode was found.

[client/src/layouts/AdminLayout.jsx:127](../../client/src/layouts/AdminLayout.jsx#L127); [client/src/layouts/DashboardLayout.jsx:120](../../client/src/layouts/DashboardLayout.jsx#L120)

Card shadow `0 1px 2px rgba(0,0,0,.03),0 8px 30px rgba(0,0,0,.04)`; hover `0 4px 6px rgba(0,0,0,.03),0 14px 40px rgba(0,0,0,.07)`; dropdown `0 10px 30px rgba(0,0,0,.10),0 2px 8px rgba(0,0,0,.05)`. Transition tiers150/220/320ms and public180/320/600ms coexist, easing(.22,1,.36,1). Reduced-motion CSS/Framer paths exist; full behavior requires browser verification. Token inventory retains exact declarations.

## Component design reference

| Component | Variants/states/appearance | Source |
| --- | --- | --- |
| Actions | Primary inline-flex min44px, pad10px16px, gap8px, radius12px,14px/20px/500. Secondary white/slate outlined; tertiary transparent #64748b→hover #f1f5f9. Destructive #fef2f2/#fecaca/#b91c1c→#fee2e2/#fca5a5/#991b1b. Disabled #f1f5f9/#e2e8f0/#94a3b8, opacity.75. Icon40px/table44px; compact36px/12px text. Inverse variants for dark surfaces. | [client/src/styles/dashboard.css:1](../../client/src/styles/dashboard.css#L1) |
| PublicButton | Router link/external anchor/button according to props, primary/secondary/inverse classes, decorative arrow. Public styling is related but separate from dashboard action classes. | [client/src/components/public/PublicButton.jsx:1](../../client/src/components/public/PublicButton.jsx#L1) |
| Fields/search/textarea | Inherited font, border #e4e4e7→hover #d4d4d8→focus #a1a1aa with4px near-black .04 ring. Invalid #b91c1c/red .08 ring, disabled opacity.6. Search/clear icons and helper labels are page-local. | [client/src/index.css:1](../../client/src/index.css#L1) |
| CustomSelect | Single/multiple/searchable/compact;48px normal/40px compact; radius12px; zinc/white surfaces; selected slate. Portal z10000, max-height288px, viewport flip/clamp. Combobox/listbox/option semantics, arrows/Home/End/typeahead/Enter/Escape/Tab, empty/disabled states. | [client/src/components/CustomSelect.jsx:1](../../client/src/components/CustomSelect.jsx#L1) |
| Checkbox/radio/choices | Native and controlled choice cards for dynamic fields, required/disabled/selected and quantity states. No universal standalone checkbox/radio primitive. | [client/src/pages/NewOrder.jsx:1](../../client/src/pages/NewOrder.jsx#L1) |
| Cards/tables | White/zinc-50, zinc borders, generous rounding. Metric/service/package/order cards page-composed. Tables14px body/12px metadata, small uppercase headers and divider rows; mobile cards/overflow alternatives. | [client/src/pages/admin/AdminOrders.jsx:1](../../client/src/pages/admin/AdminOrders.jsx#L1) |
| Modal | Native dialog portal; white bordered radius16px,p20/sm24px,shadow-xl. Backdrop rgb(9 9 11 / .45),blur3px. visualViewport max-height minus32px, sticky actions, body lock/focus restore; busy dismissal blocked. | [client/src/components/Modal.jsx:1](../../client/src/components/Modal.jsx#L1) |
| ConfirmDialog | Alertdialog, warning icon, cancel initial focus, destructive/primary actions, busy feedback. | [client/src/components/ConfirmDialog.jsx:1](../../client/src/components/ConfirmDialog.jsx#L1) |
| Account dropdown | Initial/name/role/logout; Admin focus-within differs from client hover-only. No separate notification center. Keyboard/touch requires verification. | [client/src/layouts/DashboardLayout.jsx:1](../../client/src/layouts/DashboardLayout.jsx#L1) |
| Tabs/filters/pagination | Page-local buttons/selects and ActiveFilters removable chips. Most lists use visibleCount/Show More; ad-credit ledger pages50. Not universal server pagination. | [client/src/components/ActiveFilters.jsx:1](../../client/src/components/ActiveFilters.jsx#L1) |
| Order status badges | Small pill/icon: pending/hold amber, scheduled violet, active blue, completed emerald, cancel/fail red, fallback zinc. Display aliases exceed schema states. | [client/src/components/OrderStatusBadge.jsx:1](../../client/src/components/OrderStatusBadge.jsx#L1) |
| Payment/role badges | Paid/collected = Payment Done emerald; pending amber; processing/refunded blue; failed red. Refunded display is not refund implementation. RoleBadge neutral zinc. | [client/src/components/PaymentStatusBadge.jsx:1](../../client/src/components/PaymentStatusBadge.jsx#L1) |
| Toast/feedback | Sonner top-right richColors closeButton. FormFeedback alert/status; NetworkStatus offline/update prompts. | [client/src/components/FormFeedback.jsx:1](../../client/src/components/FormFeedback.jsx#L1) |
| Loading/empty/errors | Spinner/disabled submit, placeholders/contextual empty cards/retry; useAsyncResource guards stale results. Styles are not universally centralized. | [client/src/hooks/useAsyncResource.js:1](../../client/src/hooks/useAsyncResource.js#L1) |
| Order accordions/resources | Mobile aria-expanded accordion, desktop expansion at768px,175ms grid-row motion. Safe links, delivery/progress/payment/credit components reused by role. | [client/src/components/OrderActionSection.jsx:1](../../client/src/components/OrderActionSection.jsx#L1) |

## Exact CSS custom properties

| Token | Exact declaration value | Source |
| --- | --- | --- |
| `--color-page` | `#f7f7f8` | [client/src/index.css:325](../../client/src/index.css#L325) |
| `--color-surface` | `#ffffff` | [client/src/index.css:327](../../client/src/index.css#L327) |
| `--color-surface-soft` | `#fafafa` | [client/src/index.css:328](../../client/src/index.css#L328) |
| `--color-surface-muted` | `#f4f4f5` | [client/src/index.css:329](../../client/src/index.css#L329) |
| `--color-surface-hover` | `#f8f8f8` | [client/src/index.css:330](../../client/src/index.css#L330) |
| `--color-border` | `#e5e7eb` | [client/src/index.css:332](../../client/src/index.css#L332) |
| `--color-border-soft` | `#ededee` | [client/src/index.css:333](../../client/src/index.css#L333) |
| `--color-border-strong` | `#d4d4d8` | [client/src/index.css:334](../../client/src/index.css#L334) |
| `--color-text-primary` | `#18181b` | [client/src/index.css:336](../../client/src/index.css#L336) |
| `--color-text-secondary` | `#3f3f46` | [client/src/index.css:337](../../client/src/index.css#L337) |
| `--color-text-body` | `#52525b` | [client/src/index.css:338](../../client/src/index.css#L338) |
| `--color-text-muted` | `#71717a` | [client/src/index.css:339](../../client/src/index.css#L339) |
| `--color-text-subtle` | `#a1a1aa` | [client/src/index.css:340](../../client/src/index.css#L340) |
| `--color-success` | `#15803d` | [client/src/index.css:342](../../client/src/index.css#L342) |
| `--color-success-bg` | `#f0fdf4` | [client/src/index.css:343](../../client/src/index.css#L343) |
| `--color-success-border` | `#bbf7d0` | [client/src/index.css:344](../../client/src/index.css#L344) |
| `--color-warning` | `#a16207` | [client/src/index.css:346](../../client/src/index.css#L346) |
| `--color-warning-bg` | `#fefce8` | [client/src/index.css:347](../../client/src/index.css#L347) |
| `--color-warning-border` | `#fde68a` | [client/src/index.css:348](../../client/src/index.css#L348) |
| `--color-danger` | `#dc2626` | [client/src/index.css:350](../../client/src/index.css#L350) |
| `--color-danger-bg` | `#fef2f2` | [client/src/index.css:351](../../client/src/index.css#L351) |
| `--color-danger-border` | `#fecaca` | [client/src/index.css:352](../../client/src/index.css#L352) |
| `--color-info` | `#2563eb` | [client/src/index.css:354](../../client/src/index.css#L354) |
| `--color-info-bg` | `#eff6ff` | [client/src/index.css:355](../../client/src/index.css#L355) |
| `--color-info-border` | `#bfdbfe` | [client/src/index.css:356](../../client/src/index.css#L356) |
| `--shadow-card` | `0 1px 2px rgba(0, 0, 0, 0.03),     0 8px 30px rgba(0, 0, 0, 0.04)` | [client/src/index.css:358](../../client/src/index.css#L358) |
| `--shadow-card-hover` | `0 4px 6px rgba(0, 0, 0, 0.03),     0 14px 40px rgba(0, 0, 0, 0.07)` | [client/src/index.css:362](../../client/src/index.css#L362) |
| `--shadow-dropdown` | `0 10px 30px rgba(0, 0, 0, 0.10),     0 2px 8px rgba(0, 0, 0, 0.05)` | [client/src/index.css:366](../../client/src/index.css#L366) |
| `--transition-fast` | `150ms ease` | [client/src/index.css:370](../../client/src/index.css#L370) |
| `--transition-normal` | `220ms ease` | [client/src/index.css:371](../../client/src/index.css#L371) |
| `--transition-slow` | `320ms ease` | [client/src/index.css:372](../../client/src/index.css#L372) |
| `--public-max-width` | `1400px` | [client/src/index.css:380](../../client/src/index.css#L380) |
| `--public-content-width` | `1280px` | [client/src/index.css:381](../../client/src/index.css#L381) |
| `--public-radius-sm` | `12px` | [client/src/index.css:383](../../client/src/index.css#L383) |
| `--public-radius-md` | `18px` | [client/src/index.css:384](../../client/src/index.css#L384) |
| `--public-radius-lg` | `24px` | [client/src/index.css:385](../../client/src/index.css#L385) |
| `--public-radius-xl` | `32px` | [client/src/index.css:386](../../client/src/index.css#L386) |
| `--public-section-space` | `7rem` | [client/src/index.css:388](../../client/src/index.css#L388) |
| `--public-motion-fast` | `180ms` | [client/src/index.css:390](../../client/src/index.css#L390) |
| `--public-motion-base` | `320ms` | [client/src/index.css:391](../../client/src/index.css#L391) |
| `--public-motion-slow` | `600ms` | [client/src/index.css:392](../../client/src/index.css#L392) |
| `--public-ease` | `cubic-bezier(0.22, 1, 0.36, 1)` | [client/src/index.css:394](../../client/src/index.css#L394) |
| `--button-bg` | `#334155` | [client/src/index.css:645](../../client/src/index.css#L645) |
| `--button-text` | `#fff` | [client/src/index.css:646](../../client/src/index.css#L646) |
| `--button-border` | `#334155` | [client/src/index.css:647](../../client/src/index.css#L647) |
| `--button-hover-bg` | `#1e293b` | [client/src/index.css:648](../../client/src/index.css#L648) |
| `--button-hover-border` | `#1e293b` | [client/src/index.css:649](../../client/src/index.css#L649) |
| `--button-bg` | `#fff` | [client/src/index.css:671](../../client/src/index.css#L671) |
| `--button-text` | `#334155` | [client/src/index.css:672](../../client/src/index.css#L672) |
| `--button-border` | `#e2e8f0` | [client/src/index.css:673](../../client/src/index.css#L673) |
| `--button-hover-bg` | `#f8fafc` | [client/src/index.css:674](../../client/src/index.css#L674) |
| `--button-hover-border` | `#cbd5e1` | [client/src/index.css:675](../../client/src/index.css#L675) |
| `--button-bg` | `transparent` | [client/src/index.css:678](../../client/src/index.css#L678) |
| `--button-text` | `#334155` | [client/src/index.css:672](../../client/src/index.css#L672) |
| `--button-border` | `#cbd5e1` | [client/src/index.css:680](../../client/src/index.css#L680) |
| `--button-hover-bg` | `#f1f5f9` | [client/src/index.css:681](../../client/src/index.css#L681) |
| `--button-hover-border` | `#94a3b8` | [client/src/index.css:682](../../client/src/index.css#L682) |
| `--button-bg` | `transparent` | [client/src/index.css:678](../../client/src/index.css#L678) |
| `--button-text` | `#475569` | [client/src/index.css:686](../../client/src/index.css#L686) |
| `--button-border` | `transparent` | [client/src/index.css:687](../../client/src/index.css#L687) |
| `--button-hover-bg` | `#f1f5f9` | [client/src/index.css:681](../../client/src/index.css#L681) |
| `--button-hover-border` | `transparent` | [client/src/index.css:689](../../client/src/index.css#L689) |
| `--action-hover-shadow` | `none` | [client/src/index.css:690](../../client/src/index.css#L690) |
| `--action-lift` | `0px` | [client/src/index.css:691](../../client/src/index.css#L691) |
| `--action-pressed-shadow` | `none` | [client/src/index.css:692](../../client/src/index.css#L692) |
| `--button-bg` | `#fef2f2` | [client/src/index.css:696](../../client/src/index.css#L696) |
| `--button-text` | `#b91c1c` | [client/src/index.css:697](../../client/src/index.css#L697) |
| `--button-border` | `#fecaca` | [client/src/index.css:698](../../client/src/index.css#L698) |
| `--button-hover-bg` | `#fee2e2` | [client/src/index.css:699](../../client/src/index.css#L699) |
| `--button-hover-border` | `#fca5a5` | [client/src/index.css:700](../../client/src/index.css#L700) |
| `--action-hover-shadow` | `0 3px 8px rgb(185 28 28 / 0.08)` | [client/src/index.css:701](../../client/src/index.css#L701) |
| `--action-lift` | `0px` | [client/src/index.css:691](../../client/src/index.css#L691) |
| `--action-hover-shadow` | `none` | [client/src/index.css:690](../../client/src/index.css#L690) |
| `--action-pressed-shadow` | `none` | [client/src/index.css:692](../../client/src/index.css#L692) |
| `--action-lift` | `-1px` | [client/src/index.css:718](../../client/src/index.css#L718) |
| `--action-hover-shadow` | `0 2px 5px rgb(15 23 42 / 0.06)` | [client/src/index.css:718](../../client/src/index.css#L718) |
| `--control-border` | `#e4e4e7` | [client/src/index.css:859](../../client/src/index.css#L859) |
| `--control-hover-border` | `#d4d4d8` | [client/src/index.css:859](../../client/src/index.css#L859) |
| `--control-focus-border` | `#a1a1aa` | [client/src/index.css:859](../../client/src/index.css#L859) |
| `--control-focus-shadow` | `0 0 0 4px rgb(24 24 27 / 0.04)` | [client/src/index.css:859](../../client/src/index.css#L859) |
| `--action-lift` | `0px` | [client/src/styles/dashboard.css:115](../../client/src/styles/dashboard.css#L115) |
| `--action-hover-shadow` | `none` | [client/src/styles/dashboard.css:116](../../client/src/styles/dashboard.css#L116) |
| `--action-pressed-shadow` | `none` | [client/src/styles/dashboard.css:117](../../client/src/styles/dashboard.css#L117) |
| `--action-hover-shadow` | `0 3px 8px rgb(185 28 28 / 0.08)` | [client/src/styles/dashboard.css:128](../../client/src/styles/dashboard.css#L128) |
| `--action-lift` | `-1px` | [client/src/styles/dashboard.css:395](../../client/src/styles/dashboard.css#L395) |
| `--action-hover-shadow` | `0 2px 5px rgb(15 23 42 / 0.06)` | [client/src/styles/dashboard.css:396](../../client/src/styles/dashboard.css#L396) |

## All literal color expressions

Unique source hex/rgb/hsl/oklch expressions, occurrence count and first usage. Alpha requires compositing against the real background. These include gradients/local decoration; source presence does not prove routed use. Surface/text/status categorization is established above and by linked context rather than promoting every literal to a brand color.

| Literal | RGB / alpha | Occurrences | Example usage |
| --- | --- | --- | --- |
| `#059669` | 5, 150, 105 | 1 | [client/src/styles/dashboard.css:171](../../client/src/styles/dashboard.css#L171) |
| `#09090b` | 9, 9, 11 | 1 | [client/src/components/public/home/FinalCTA.jsx:15](../../client/src/components/public/home/FinalCTA.jsx#L15) |
| `#0f172a` | 15, 23, 42 | 1 | [client/src/styles/dashboard.css:415](../../client/src/styles/dashboard.css#L415) |
| `#15803d` | 21, 128, 61 | 1 | [client/src/index.css:342](../../client/src/index.css#L342) |
| `#18181b` | 24, 24, 27 | 9 | [client/src/index.css:22](../../client/src/index.css#L22) |
| `#1e293b` | 30, 41, 59 | 9 | [client/src/index.css:648](../../client/src/index.css#L648) |
| `#2563eb` | 37, 99, 235 | 1 | [client/src/index.css:354](../../client/src/index.css#L354) |
| `#334155` | 51, 65, 85 | 8 | [client/src/index.css:645](../../client/src/index.css#L645) |
| `#3b82f6` | 59, 130, 246 | 1 | [client/src/styles/dashboard.css:531](../../client/src/styles/dashboard.css#L531) |
| `#3f3f46` | 63, 63, 70 | 1 | [client/src/index.css:337](../../client/src/index.css#L337) |
| `#475569` | 71, 85, 105 | 3 | [client/src/index.css:686](../../client/src/index.css#L686) |
| `#52525b` | 82, 82, 91 | 5 | [client/src/index.css:338](../../client/src/index.css#L338) |
| `#64748b` | 100, 116, 139 | 11 | [client/src/index.css:720](../../client/src/index.css#L720) |
| `#71717a` | 113, 113, 122 | 3 | [client/src/index.css:187](../../client/src/index.css#L187) |
| `#7c3aed` | 124, 58, 237 | 1 | [client/src/styles/dashboard.css:535](../../client/src/styles/dashboard.css#L535) |
| `#94a3b8` | 148, 163, 184 | 4 | [client/src/index.css:682](../../client/src/index.css#L682) |
| `#991b1b` | 153, 27, 27 | 1 | [client/src/styles/dashboard.css:138](../../client/src/styles/dashboard.css#L138) |
| `#a16207` | 161, 98, 7 | 1 | [client/src/index.css:346](../../client/src/index.css#L346) |
| `#a1a1aa` | 161, 161, 170 | 5 | [client/src/index.css:207](../../client/src/index.css#L207) |
| `#a78bfa` | 167, 139, 250 | 1 | [client/src/styles/dashboard.css:575](../../client/src/styles/dashboard.css#L575) |
| `#b45309` | 180, 83, 9 | 1 | [client/src/styles/dashboard.css:175](../../client/src/styles/dashboard.css#L175) |
| `#b91c1c` | 185, 28, 28 | 5 | [client/src/index.css:697](../../client/src/index.css#L697) |
| `#bbf7d0` | 187, 247, 208 | 1 | [client/src/index.css:344](../../client/src/index.css#L344) |
| `#bfdbfe` | 191, 219, 254 | 1 | [client/src/index.css:356](../../client/src/index.css#L356) |
| `#c4b5fd` | 196, 181, 253 | 1 | [client/src/styles/dashboard.css:515](../../client/src/styles/dashboard.css#L515) |
| `#c4c4c7` | 196, 196, 199 | 2 | [client/src/index.css:245](../../client/src/index.css#L245) |
| `#cbd5e1` | 203, 213, 225 | 7 | [client/src/index.css:675](../../client/src/index.css#L675) |
| `#d4d4d8` | 212, 212, 216 | 4 | [client/src/index.css:272](../../client/src/index.css#L272) |
| `#dc2626` | 220, 38, 38 | 1 | [client/src/index.css:350](../../client/src/index.css#L350) |
| `#e2e8f0` | 226, 232, 240 | 10 | [client/src/index.css:673](../../client/src/index.css#L673) |
| `#e4e4e7` | 228, 228, 231 | 7 | [client/src/index.css:230](../../client/src/index.css#L230) |
| `#e5e7eb` | 229, 231, 235 | 1 | [client/src/index.css:332](../../client/src/index.css#L332) |
| `#e8e7e3` | 232, 231, 227 | 2 | [client/src/components/public/PublicFooter.jsx:53](../../client/src/components/public/PublicFooter.jsx#L53) |
| `#ededee` | 237, 237, 238 | 1 | [client/src/index.css:333](../../client/src/index.css#L333) |
| `#eff6ff` | 239, 246, 255 | 1 | [client/src/index.css:355](../../client/src/index.css#L355) |
| `#f0f0ee` | 240, 240, 238 | 1 | [client/src/pages/Login.jsx:51](../../client/src/pages/Login.jsx#L51) |
| `#f0fdf4` | 240, 253, 244 | 1 | [client/src/index.css:343](../../client/src/index.css#L343) |
| `#f1f5f9` | 241, 245, 249 | 4 | [client/src/index.css:681](../../client/src/index.css#L681) |
| `#f2f2f0` | 242, 242, 240 | 3 | [client/src/components/public/about/AboutImpact.jsx:13](../../client/src/components/public/about/AboutImpact.jsx#L13) |
| `#f4f4f5` | 244, 244, 245 | 5 | [client/src/index.css:329](../../client/src/index.css#L329) |
| `#f5f3ff` | 245, 243, 255 | 1 | [client/src/styles/dashboard.css:516](../../client/src/styles/dashboard.css#L516) |
| `#f7f7f5` | 247, 247, 245 | 6 | [client/src/pages/Services.jsx:310](../../client/src/pages/Services.jsx#L310) |
| `#f7f7f8` | 247, 247, 248 | 7 | [client/src/index.css:21](../../client/src/index.css#L21) |
| `#f7f7ff` | 247, 247, 255 | 1 | [client/src/styles/dashboard.css:461](../../client/src/styles/dashboard.css#L461) |
| `#f8f8f8` | 248, 248, 248 | 1 | [client/src/index.css:330](../../client/src/index.css#L330) |
| `#f8fafc` | 248, 250, 252 | 7 | [client/src/index.css:674](../../client/src/index.css#L674) |
| `#f8faff` | 248, 250, 255 | 1 | [client/src/styles/dashboard.css:461](../../client/src/styles/dashboard.css#L461) |
| `#fafafa` | 250, 250, 250 | 2 | [client/src/index.css:328](../../client/src/index.css#L328) |
| `#fbfaff` | 251, 250, 255 | 1 | [client/src/styles/dashboard.css:516](../../client/src/styles/dashboard.css#L516) |
| `#fca5a5` | 252, 165, 165 | 2 | [client/src/index.css:700](../../client/src/index.css#L700) |
| `#fde68a` | 253, 230, 138 | 1 | [client/src/index.css:348](../../client/src/index.css#L348) |
| `#fecaca` | 254, 202, 202 | 4 | [client/src/index.css:352](../../client/src/index.css#L352) |
| `#fee2e2` | 254, 226, 226 | 2 | [client/src/index.css:699](../../client/src/index.css#L699) |
| `#fef2f2` | 254, 242, 242 | 4 | [client/src/index.css:351](../../client/src/index.css#L351) |
| `#fefce8` | 254, 252, 232 | 1 | [client/src/index.css:347](../../client/src/index.css#L347) |
| `#fff` | 255, 255, 255 | 19 | [client/src/index.css:327](../../client/src/index.css#L327) |
| `#ffffff` | 255, 255, 255 | 5 | [client/src/index.css:327](../../client/src/index.css#L327) |
| `rgb(0 0 0 / 30%)` | Preserve expression and alpha | 1 | [client/src/index.css:93](../../client/src/index.css#L93) |
| `rgb(129 140 248 / .11)` | Preserve expression and alpha | 1 | [client/src/styles/dashboard.css:471](../../client/src/styles/dashboard.css#L471) |
| `rgb(15 23 42 / 0.025)` | Preserve expression and alpha | 1 | [client/src/styles/dashboard.css:230](../../client/src/styles/dashboard.css#L230) |
| `rgb(15 23 42 / 0.04)` | Preserve expression and alpha | 1 | [client/src/styles/dashboard.css:219](../../client/src/styles/dashboard.css#L219) |
| `rgb(15 23 42 / 0.05)` | Preserve expression and alpha | 2 | [client/src/index.css:666](../../client/src/index.css#L666) |
| `rgb(15 23 42 / 0.06)` | Preserve expression and alpha | 3 | [client/src/index.css:718](../../client/src/index.css#L718) |
| `rgb(15 23 42 / 0.09)` | Preserve expression and alpha | 1 | [client/src/index.css:730](../../client/src/index.css#L730) |
| `rgb(185 28 28 / 0.08)` | Preserve expression and alpha | 3 | [client/src/index.css:701](../../client/src/index.css#L701) |
| `rgb(24 24 27 / 0.04)` | Preserve expression and alpha | 1 | [client/src/index.css:859](../../client/src/index.css#L859) |
| `rgb(24 24 27 / 25%)` | Preserve expression and alpha | 1 | [client/src/index.css:157](../../client/src/index.css#L157) |
| `rgb(24 24 27 / 50%)` | Preserve expression and alpha | 1 | [client/src/index.css:140](../../client/src/index.css#L140) |
| `rgb(255 255 255 / 0.04)` | Preserve expression and alpha | 2 | [client/src/styles/dashboard.css:420](../../client/src/styles/dashboard.css#L420) |
| `rgb(255 255 255 / 0.08)` | Preserve expression and alpha | 1 | [client/src/styles/dashboard.css:447](../../client/src/styles/dashboard.css#L447) |
| `rgb(255 255 255 / 0.1)` | Preserve expression and alpha | 1 | [client/src/styles/dashboard.css:435](../../client/src/styles/dashboard.css#L435) |
| `rgb(255 255 255 / 0.16)` | Preserve expression and alpha | 1 | [client/src/styles/dashboard.css:421](../../client/src/styles/dashboard.css#L421) |
| `rgb(255 255 255 / 0.24)` | Preserve expression and alpha | 1 | [client/src/styles/dashboard.css:436](../../client/src/styles/dashboard.css#L436) |
| `rgb(255 255 255 / 92%)` | Preserve expression and alpha | 1 | [client/src/index.css:90](../../client/src/index.css#L90) |
| `rgb(51 65 85 / .06)` | Preserve expression and alpha | 1 | [client/src/styles/dashboard.css:462](../../client/src/styles/dashboard.css#L462) |
| `rgb(51 65 85 / .09)` | Preserve expression and alpha | 1 | [client/src/styles/dashboard.css:571](../../client/src/styles/dashboard.css#L571) |
| `rgb(9 9 11 / 0.45)` | Preserve expression and alpha | 1 | [client/src/styles/dashboard.css:14](../../client/src/styles/dashboard.css#L14) |
| `rgb(96 165 250 / .09)` | Preserve expression and alpha | 1 | [client/src/styles/dashboard.css:483](../../client/src/styles/dashboard.css#L483) |
| `rgba(0, 0, 0, 0.03)` | Preserve expression and alpha | 2 | [client/src/index.css:359](../../client/src/index.css#L359) |
| `rgba(0, 0, 0, 0.04)` | Preserve expression and alpha | 1 | [client/src/index.css:360](../../client/src/index.css#L360) |
| `rgba(0, 0, 0, 0.05)` | Preserve expression and alpha | 1 | [client/src/index.css:368](../../client/src/index.css#L368) |
| `rgba(0, 0, 0, 0.07)` | Preserve expression and alpha | 1 | [client/src/index.css:364](../../client/src/index.css#L364) |
| `rgba(0, 0, 0, 0.10)` | Preserve expression and alpha | 1 | [client/src/index.css:367](../../client/src/index.css#L367) |
| `rgba(0,0,0,0.28)` | Preserve expression and alpha | 2 | [client/src/components/public/contact/ContactCTA.jsx:127](../../client/src/components/public/contact/ContactCTA.jsx#L127) |
| `rgba(161, 161, 170, 0.18)` | Preserve expression and alpha | 1 | [client/src/index.css:460](../../client/src/index.css#L460) |
| `rgba(229, 231, 235, 0.8)` | Preserve expression and alpha | 1 | [client/src/index.css:436](../../client/src/index.css#L436) |
| `rgba(24, 24, 27, 0.18)` | Preserve expression and alpha | 1 | [client/src/index.css:545](../../client/src/index.css#L545) |
| `rgba(24,24,27,0.018)` | Preserve expression and alpha | 2 | [client/src/components/public/PublicHero.jsx:39](../../client/src/components/public/PublicHero.jsx#L39) |
| `rgba(24,24,27,0.075)` | Preserve expression and alpha | 2 | [client/src/components/public/PublicHero.jsx:39](../../client/src/components/public/PublicHero.jsx#L39) |
| `rgba(255, 255, 255, 0.24)` | Preserve expression and alpha | 2 | [client/src/index.css:294](../../client/src/index.css#L294) |
| `rgba(255, 255, 255, 0.42)` | Preserve expression and alpha | 1 | [client/src/index.css:316](../../client/src/index.css#L316) |
| `rgba(255, 255, 255, 0.72)` | Preserve expression and alpha | 1 | [client/src/index.css:437](../../client/src/index.css#L437) |
| `rgba(255,255,255,0.11)` | Preserve expression and alpha | 1 | [client/src/components/public/PublicDarkCTA.jsx:16](../../client/src/components/public/PublicDarkCTA.jsx#L16) |
| `rgba(255,255,255,0.13)` | Preserve expression and alpha | 1 | [client/src/pages/Login.jsx:112](../../client/src/pages/Login.jsx#L112) |
| `rgba(255,255,255,0.48)` | Preserve expression and alpha | 1 | [client/src/components/public/PublicFooter.jsx:59](../../client/src/components/public/PublicFooter.jsx#L59) |
| `rgba(255,255,255,0.9)` | Preserve expression and alpha | 1 | [client/src/pages/Login.jsx:78](../../client/src/pages/Login.jsx#L78) |
| `rgba(39, 39, 42, 0.24)` | Preserve expression and alpha | 1 | [client/src/index.css:461](../../client/src/index.css#L461) |
| `rgba(63, 63, 70, 0.24)` | Preserve expression and alpha | 1 | [client/src/index.css:459](../../client/src/index.css#L459) |

## Tailwind color utility inventory

Exact canonical values below are from the installed Tailwind v4 theme.css, not a v3 hex approximation. OKLCH is the actual CSS representation; HEX/RGB columns are derived rounded sRGB conversions with channel clipping, not exact gamut/alpha equivalents. Preserve canonical values. Observed opacity modifiers change composited color. transparent/currentColor depend on context. Neutral utilities serve surface/text/border; chromatic utilities chiefly status/local accent. Linked usage determines actual role.

| Utility suffix | Exact canonical color | Derived sRGB HEX | Derived RGB | Observed alpha modifiers | Example |
| --- | --- | --- | --- | --- | --- |
| amber-200 | `oklch(92.4% 0.12 95.746)` | #FEE685 | 254, 230, 133 | none | [client/src/components/OrderStatusBadge.jsx:4](../../client/src/components/OrderStatusBadge.jsx#L4) |
| amber-50 | `oklch(98.7% 0.022 95.277)` | #FFFBEB | 255, 251, 235 | none | [client/src/components/ConfirmDialog.jsx:11](../../client/src/components/ConfirmDialog.jsx#L11) |
| amber-700 | `oklch(55.5% 0.163 48.998)` | #BB4D00 | 187, 77, 0 | none | [client/src/components/AdCreditCheckout.jsx:25](../../client/src/components/AdCreditCheckout.jsx#L25) |
| amber-800 | `oklch(47.3% 0.137 46.201)` | #973C00 | 151, 60, 0 | none | [client/src/pages/NewOrder.jsx:4600](../../client/src/pages/NewOrder.jsx#L4600) |
| amber-900 | `oklch(41.4% 0.112 45.904)` | #7B3306 | 123, 51, 6 | none | [client/src/components/ServiceAccessEditor.jsx:58](../../client/src/components/ServiceAccessEditor.jsx#L58) |
| amber-950 | `oklch(27.9% 0.077 45.635)` | #461901 | 70, 25, 1 | none | [client/src/pages/NewOrder.jsx:5690](../../client/src/pages/NewOrder.jsx#L5690) |
| black | `#000` | #000000 | 0,0,0 | 10 | [client/src/pages/NewOrder.jsx:6165](../../client/src/pages/NewOrder.jsx#L6165) |
| blue-100 | `oklch(93.2% 0.032 255.585)` | #DBEAFE | 219, 234, 254 | none | [client/src/components/ServiceTemplatePicker.jsx:29](../../client/src/components/ServiceTemplatePicker.jsx#L29) |
| blue-200 | `oklch(88.2% 0.059 254.128)` | #BEDBFF | 190, 219, 255 | none | [client/src/components/FormFeedback.jsx:6](../../client/src/components/FormFeedback.jsx#L6) |
| blue-300 | `oklch(80.9% 0.105 251.813)` | #8EC5FF | 142, 197, 255 | none | [client/src/pages/admin/AdminCreateService.jsx:264](../../client/src/pages/admin/AdminCreateService.jsx#L264) |
| blue-400 | `oklch(70.7% 0.165 254.624)` | #51A2FF | 81, 162, 255 | [0.025] | [client/src/pages/admin/AdminDashboard.jsx:162](../../client/src/pages/admin/AdminDashboard.jsx#L162) |
| blue-50 | `oklch(97% 0.014 254.604)` | #EFF6FF | 239, 246, 255 | 40, 50 | [client/src/components/FormFeedback.jsx:6](../../client/src/components/FormFeedback.jsx#L6) |
| blue-500 | `oklch(62.3% 0.214 259.815)` | #2B7FFF | 43, 127, 255 | [0.02] | [client/src/components/ServiceProgress.jsx:57](../../client/src/components/ServiceProgress.jsx#L57) |
| blue-600 | `oklch(54.6% 0.245 262.881)` | #155DFC | 21, 93, 252 | none | [client/src/pages/admin/AdminCreateService.jsx:212](../../client/src/pages/admin/AdminCreateService.jsx#L212) |
| blue-700 | `oklch(48.8% 0.243 264.376)` | #1447E6 | 20, 71, 230 | none | [client/src/components/OrderStatusBadge.jsx:7](../../client/src/components/OrderStatusBadge.jsx#L7) |
| blue-800 | `oklch(42.4% 0.199 265.638)` | #193CB8 | 25, 60, 184 | none | [client/src/components/FormFeedback.jsx:6](../../client/src/components/FormFeedback.jsx#L6) |
| cyan-100 | `oklch(95.6% 0.045 203.388)` | #CEFAFE | 206, 250, 254 | 40, 50 | [client/src/pages/admin/AdminCreateService.jsx:2079](../../client/src/pages/admin/AdminCreateService.jsx#L2079) |
| cyan-300 | `oklch(86.5% 0.127 207.078)` | #53EAFD | 83, 234, 253 | [0.025], [0.035], [0.03], [0.045], [0.04], [0.06] | [client/src/pages/Dashboard.jsx:181](../../client/src/pages/Dashboard.jsx#L181) |
| cyan-400 | `oklch(78.9% 0.154 211.53)` | #00D3F2 | 0, 211, 242 | [0.025] | [client/src/pages/Dashboard.jsx:116](../../client/src/pages/Dashboard.jsx#L116) |
| cyan-600 | `oklch(60.9% 0.126 221.723)` | #0092B8 | 0, 146, 184 | 70 | [client/src/pages/Dashboard.jsx:196](../../client/src/pages/Dashboard.jsx#L196) |
| emerald-100 | `oklch(95% 0.052 163.051)` | #D0FAE5 | 208, 250, 229 | none | [client/src/pages/admin/AdminServices.jsx:841](../../client/src/pages/admin/AdminServices.jsx#L841) |
| emerald-200 | `oklch(90.5% 0.093 164.15)` | #A4F4CF | 164, 244, 207 | 80 | [client/src/components/FormFeedback.jsx:5](../../client/src/components/FormFeedback.jsx#L5) |
| emerald-300 | `oklch(84.5% 0.143 164.978)` | #5EE9B5 | 94, 233, 181 | none | [client/src/pages/NewOrder.jsx:6400](../../client/src/pages/NewOrder.jsx#L6400) |
| emerald-50 | `oklch(97.9% 0.021 166.113)` | #ECFDF5 | 236, 253, 245 | none | [client/src/components/AdCreditBreakdown.jsx:5](../../client/src/components/AdCreditBreakdown.jsx#L5) |
| emerald-500 | `oklch(69.6% 0.17 162.48)` | #00BC7D | 0, 188, 125 | none | [client/src/components/ServiceProgress.jsx:49](../../client/src/components/ServiceProgress.jsx#L49) |
| emerald-600 | `oklch(59.6% 0.145 163.225)` | #009966 | 0, 153, 102 | none | [client/src/pages/OrderHistory.jsx:647](../../client/src/pages/OrderHistory.jsx#L647) |
| emerald-700 | `oklch(50.8% 0.118 165.612)` | #007A55 | 0, 122, 85 | none | [client/src/components/AdCreditCheckout.jsx:31](../../client/src/components/AdCreditCheckout.jsx#L31) |
| emerald-800 | `oklch(43.2% 0.095 166.913)` | #006045 | 0, 96, 69 | none | [client/src/components/AdCreditBreakdown.jsx:5](../../client/src/components/AdCreditBreakdown.jsx#L5) |
| red-100 | `oklch(93.6% 0.032 17.717)` | #FFE2E2 | 255, 226, 226 | none | [client/src/pages/Dashboard.jsx:324](../../client/src/pages/Dashboard.jsx#L324) |
| red-200 | `oklch(88.5% 0.062 18.334)` | #FFC9C9 | 255, 201, 201 | none | [client/src/components/FormFeedback.jsx:4](../../client/src/components/FormFeedback.jsx#L4) |
| red-300 | `oklch(80.8% 0.114 19.571)` | #FFA2A2 | 255, 162, 162 | none | [client/src/pages/NewOrder.jsx:6329](../../client/src/pages/NewOrder.jsx#L6329) |
| red-400 | `oklch(70.4% 0.191 22.216)` | #FF6467 | 255, 100, 103 | none | [client/src/pages/Login.jsx:303](../../client/src/pages/Login.jsx#L303) |
| red-50 | `oklch(97.1% 0.013 17.38)` | #FEF2F2 | 254, 242, 242 | 30, 70 | [client/src/components/FormFeedback.jsx:4](../../client/src/components/FormFeedback.jsx#L4) |
| red-500 | `oklch(63.7% 0.237 25.331)` | #FB2C36 | 251, 44, 54 | 10 | [client/src/pages/NewOrder.jsx:1038](../../client/src/pages/NewOrder.jsx#L1038) |
| red-600 | `oklch(57.7% 0.245 27.325)` | #E7000B | 231, 0, 11 | 70, 80 | [client/src/components/OrderAdCredit.jsx:66](../../client/src/components/OrderAdCredit.jsx#L66) |
| red-700 | `oklch(50.5% 0.213 27.518)` | #C10007 | 193, 0, 7 | none | [client/src/components/AdCreditWallet.jsx:23](../../client/src/components/AdCreditWallet.jsx#L23) |
| red-800 | `oklch(44.4% 0.177 26.899)` | #9F0712 | 159, 7, 18 | none | [client/src/components/ConfirmDialog.jsx:41](../../client/src/components/ConfirmDialog.jsx#L41) |
| red-900 | `oklch(39.6% 0.141 25.723)` | #82181A | 130, 24, 26 | none | [client/src/pages/admin/AdminCreateService.jsx:2228](../../client/src/pages/admin/AdminCreateService.jsx#L2228) |
| sky-200 | `oklch(90.1% 0.058 230.902)` | #B8E6FE | 184, 230, 254 | none | [client/src/pages/admin/AdminContactSubmissions.jsx:31](../../client/src/pages/admin/AdminContactSubmissions.jsx#L31) |
| sky-50 | `oklch(97.7% 0.013 236.62)` | #F0F9FF | 240, 249, 255 | none | [client/src/pages/admin/AdminContactSubmissions.jsx:31](../../client/src/pages/admin/AdminContactSubmissions.jsx#L31) |
| sky-700 | `oklch(50% 0.134 242.749)` | #0069A8 | 0, 105, 168 | none | [client/src/pages/admin/AdminContactSubmissions.jsx:31](../../client/src/pages/admin/AdminContactSubmissions.jsx#L31) |
| slate-100 | `oklch(96.8% 0.007 247.896)` | #F1F5F9 | 241, 245, 249 | none | [client/src/components/CustomSelect.jsx:157](../../client/src/components/CustomSelect.jsx#L157) |
| slate-200 | `oklch(92.9% 0.013 255.508)` | #E2E8F0 | 226, 232, 240 | none | [client/src/pages/NewOrder.jsx:4426](../../client/src/pages/NewOrder.jsx#L4426) |
| slate-400 | `oklch(70.4% 0.04 256.788)` | #90A1B9 | 144, 161, 185 | none | [client/src/components/CustomSelect.jsx:137](../../client/src/components/CustomSelect.jsx#L137) |
| slate-50 | `oklch(98.4% 0.003 247.858)` | #F8FAFC | 248, 250, 252 | none | [client/src/pages/NewOrder.jsx:4426](../../client/src/pages/NewOrder.jsx#L4426) |
| slate-500 | `oklch(55.4% 0.046 257.417)` | #62748E | 98, 116, 142 | none | [client/src/components/CustomSelect.jsx:137](../../client/src/components/CustomSelect.jsx#L137) |
| slate-600 | `oklch(44.6% 0.043 257.281)` | #45556C | 69, 85, 108 | none | [client/src/components/CustomSelect.jsx:159](../../client/src/components/CustomSelect.jsx#L159) |
| slate-800 | `oklch(27.9% 0.041 260.031)` | #1D293D | 29, 41, 61 | none | [client/src/pages/NewOrder.jsx:4427](../../client/src/pages/NewOrder.jsx#L4427) |
| slate-900 | `oklch(20.8% 0.042 265.755)` | #0F172B | 15, 23, 43 | none | [client/src/components/CustomSelect.jsx:157](../../client/src/components/CustomSelect.jsx#L157) |
| violet-200 | `oklch(89.4% 0.057 293.283)` | #DDD6FF | 221, 214, 255 | none | [client/src/components/OrderStatusBadge.jsx:6](../../client/src/components/OrderStatusBadge.jsx#L6) |
| violet-50 | `oklch(96.9% 0.016 293.756)` | #F5F3FF | 245, 243, 255 | none | [client/src/components/OrderStatusBadge.jsx:6](../../client/src/components/OrderStatusBadge.jsx#L6) |
| violet-700 | `oklch(49.1% 0.27 292.581)` | #7008E7 | 112, 8, 231 | none | [client/src/components/OrderStatusBadge.jsx:6](../../client/src/components/OrderStatusBadge.jsx#L6) |
| white | `#fff` | #FFFFFF | 255,255,255 | 10, 15, 20, 25, 30, 35, 40, 45, 5, 50, 55, 60, 65, 70, 75, 80, 90, 95, [0.03], [0.04], [0.05], [0.06], [0.08], [0.12], [0.15] | [client/src/components/AdCreditCheckout.jsx:14](../../client/src/components/AdCreditCheckout.jsx#L14) |
| zinc-100 | `oklch(96.7% 0.001 286.375)` | #F4F4F5 | 244, 244, 245 | 70 | [client/src/components/AdCreditWallet.jsx:31](../../client/src/components/AdCreditWallet.jsx#L31) |
| zinc-200 | `oklch(92% 0.004 286.32)` | #E4E4E7 | 228, 228, 231 | 50, 60, 70, 80, 90, [0.35] | [client/src/components/ActiveFilters.jsx:10](../../client/src/components/ActiveFilters.jsx#L10) |
| zinc-300 | `oklch(87.1% 0.006 286.286)` | #D4D4D8 | 212, 212, 216 | 0, [0.05], [0.08], [0.12], [0.45] | [client/src/components/AdCreditCheckout.jsx:38](../../client/src/components/AdCreditCheckout.jsx#L38) |
| zinc-400 | `oklch(70.5% 0.015 286.067)` | #9F9FA9 | 159, 159, 169 | 10, 50, [0.025], [0.08] | [client/src/components/CustomSelect.jsx:138](../../client/src/components/CustomSelect.jsx#L138) |
| zinc-50 | `oklch(98.5% 0 none)` | context dependent | context dependent | 40, 50, 60, 70, 80 | [client/src/components/ActiveFilters.jsx:10](../../client/src/components/ActiveFilters.jsx#L10) |
| zinc-500 | `oklch(55.2% 0.016 285.938)` | #71717B | 113, 113, 123 | 0, 50, [0.06] | [client/src/components/ActiveFilters.jsx:8](../../client/src/components/ActiveFilters.jsx#L8) |
| zinc-600 | `oklch(44.2% 0.017 285.786)` | #52525C | 82, 82, 92 | 10 | [client/src/components/ActiveFilters.jsx:10](../../client/src/components/ActiveFilters.jsx#L10) |
| zinc-700 | `oklch(37% 0.013 285.805)` | #3F3F46 | 63, 63, 70 | none | [client/src/components/AdCreditCheckout.jsx:16](../../client/src/components/AdCreditCheckout.jsx#L16) |
| zinc-800 | `oklch(27.4% 0.006 286.033)` | #27272A | 39, 39, 42 | 40, 60, 70 | [client/src/components/ConfirmDialog.jsx:42](../../client/src/components/ConfirmDialog.jsx#L42) |
| zinc-900 | `oklch(21% 0.006 285.885)` | #18181B | 24, 24, 27 | 20, 5, 50, [0.025], [0.04], [0.055], [0.06], [0.075], [0.07] | [client/src/components/AdCreditCheckout.jsx:21](../../client/src/components/AdCreditCheckout.jsx#L21) |
| zinc-950 | `oklch(14.1% 0.005 285.823)` | #09090B | 9, 9, 11 | none | [client/src/components/ConfirmDialog.jsx:15](../../client/src/components/ConfirmDialog.jsx#L15) |

## Typography utility expressions

| Expression | Example |
| --- | --- |
| `font-bold` | [client/src/pages/NewOrder.jsx:5693](../../client/src/pages/NewOrder.jsx#L5693) |
| `font-medium` | [client/src/components/ActiveFilters.jsx:8](../../client/src/components/ActiveFilters.jsx#L8) |
| `font-normal` | [client/src/pages/admin/AdminCoupons.jsx:715](../../client/src/pages/admin/AdminCoupons.jsx#L715) |
| `font-semibold` | [client/src/components/AdCreditWallet.jsx:19](../../client/src/components/AdCreditWallet.jsx#L19) |
| `leading-4` | [client/src/pages/NewOrder.jsx:1574](../../client/src/pages/NewOrder.jsx#L1574) |
| `leading-5` | [client/src/components/AssignedPaymentPins.jsx:23](../../client/src/components/AssignedPaymentPins.jsx#L23) |
| `leading-6` | [client/src/components/ClientPaymentPinSection.jsx:13](../../client/src/components/ClientPaymentPinSection.jsx#L13) |
| `leading-7` | [client/src/pages/Services.jsx:130](../../client/src/pages/Services.jsx#L130) |
| `leading-8` | [client/src/pages/Services.jsx:130](../../client/src/pages/Services.jsx#L130) |
| `leading-[0.94]` | [client/src/components/public/PublicHero.jsx:110](../../client/src/components/public/PublicHero.jsx#L110) |
| `leading-[0.95]` | [client/src/pages/Services.jsx:314](../../client/src/pages/Services.jsx#L314) |
| `leading-[0.98]` | [client/src/pages/Login.jsx:170](../../client/src/pages/Login.jsx#L170) |
| `leading-[1.02]` | [client/src/components/public/home/EcosystemSection.jsx:84](../../client/src/components/public/home/EcosystemSection.jsx#L84) |
| `leading-[1.04]` | [client/src/components/public/contact/ContactCTA.jsx:185](../../client/src/components/public/contact/ContactCTA.jsx#L185) |
| `leading-[1.45]` | [client/src/pages/NewOrder.jsx:1490](../../client/src/pages/NewOrder.jsx#L1490) |
| `leading-[1]` | [client/src/pages/Services.jsx:124](../../client/src/pages/Services.jsx#L124) |
| `leading-none` | [client/src/components/public/about/AboutImpact.jsx:42](../../client/src/components/public/about/AboutImpact.jsx#L42) |
| `leading-relaxed` | [client/src/components/public/home/IntroSection.jsx:101](../../client/src/components/public/home/IntroSection.jsx#L101) |
| `leading-tight` | [client/src/pages/Services.jsx:205](../../client/src/pages/Services.jsx#L205) |
| `text-2xl` | [client/src/components/OnlineOnlyRoute.jsx:14](../../client/src/components/OnlineOnlyRoute.jsx#L14) |
| `text-3xl` | [client/src/components/OrderPaymentBreakdown.jsx:21](../../client/src/components/OrderPaymentBreakdown.jsx#L21) |
| `text-4xl` | [client/src/pages/Dashboard.jsx:209](../../client/src/pages/Dashboard.jsx#L209) |
| `text-5xl` | [client/src/pages/Login.jsx:170](../../client/src/pages/Login.jsx#L170) |
| `text-6xl` | [client/src/pages/Services.jsx:124](../../client/src/pages/Services.jsx#L124) |
| `text-7xl` | [client/src/pages/Services.jsx:124](../../client/src/pages/Services.jsx#L124) |
| `text-[10px]` | [client/src/components/OrderItemsOverview.jsx:154](../../client/src/components/OrderItemsOverview.jsx#L154) |
| `text-[11px]` | [client/src/components/AdCreditCheckout.jsx:42](../../client/src/components/AdCreditCheckout.jsx#L42) |
| `text-[15px]` | [client/src/pages/NewOrder.jsx:4755](../../client/src/pages/NewOrder.jsx#L4755) |
| `text-[2.75rem]` | [client/src/pages/Login.jsx:244](../../client/src/pages/Login.jsx#L244) |
| `text-[3.45rem]` | [client/src/components/public/home/EcosystemSection.jsx:90](../../client/src/components/public/home/EcosystemSection.jsx#L90) |
| `text-[3.55rem]` | [client/src/components/public/contact/ContactCTA.jsx:191](../../client/src/components/public/contact/ContactCTA.jsx#L191) |
| `text-[3.5rem]` | [client/src/pages/Login.jsx:171](../../client/src/pages/Login.jsx#L171) |
| `text-[8px]` | [client/src/components/public/hero/HomeHeroVisual.jsx:166](../../client/src/components/public/hero/HomeHeroVisual.jsx#L166) |
| `text-[9px]` | [client/src/pages/NewOrder.jsx:4790](../../client/src/pages/NewOrder.jsx#L4790) |
| `text-[clamp(1.75rem,6vw,4.5rem)]` | [client/src/pages/Services.jsx:314](../../client/src/pages/Services.jsx#L314) |
| `text-[clamp(2.8rem,7.3vw,6.6rem)]` | [client/src/components/public/home/HeroSection.jsx:47](../../client/src/components/public/home/HeroSection.jsx#L47) |
| `text-[clamp(2.8rem,7vw,6.6rem)]` | [client/src/components/public/PublicHero.jsx:110](../../client/src/components/public/PublicHero.jsx#L110) |
| `text-[var(--color-text-muted)]` | [client/src/components/public/PublicHeader.jsx:129](../../client/src/components/public/PublicHeader.jsx#L129) |
| `text-[var(--color-text-primary)]` | [client/src/components/OnlineOnlyRoute.jsx:9](../../client/src/components/OnlineOnlyRoute.jsx#L9) |
| `text-[var(--color-text-secondary)]` | [client/src/components/public/PublicHeader.jsx:277](../../client/src/components/public/PublicHeader.jsx#L277) |
| `text-base` | [client/src/components/PaymentPinForm.jsx:34](../../client/src/components/PaymentPinForm.jsx#L34) |
| `text-lg` | [client/src/components/AdCreditWallet.jsx:19](../../client/src/components/AdCreditWallet.jsx#L19) |
| `text-sm` | [client/src/components/AdCreditBreakdown.jsx:5](../../client/src/components/AdCreditBreakdown.jsx#L5) |
| `text-xl` | [client/src/components/AdCreditWallet.jsx:26](../../client/src/components/AdCreditWallet.jsx#L26) |
| `text-xs` | [client/src/components/ActiveFilters.jsx:8](../../client/src/components/ActiveFilters.jsx#L8) |
| `tracking-[-0.015em]` | [client/src/components/public/hero/AboutHeroVisual.jsx:543](../../client/src/components/public/hero/AboutHeroVisual.jsx#L543) |
| `tracking-[-0.01em]` | [client/src/pages/NewOrder.jsx:1482](../../client/src/pages/NewOrder.jsx#L1482) |
| `tracking-[-0.025em]` | [client/src/components/public/contact/ContactForm.jsx:499](../../client/src/components/public/contact/ContactForm.jsx#L499) |
| `tracking-[-0.035em]` | [client/src/components/public/SectionHeading.jsx:26](../../client/src/components/public/SectionHeading.jsx#L26) |
| `tracking-[-0.03em]` | [client/src/components/public/legal/LegalSection.jsx:49](../../client/src/components/public/legal/LegalSection.jsx#L49) |
| `tracking-[-0.045em]` | [client/src/components/public/contact/ContactCTA.jsx:186](../../client/src/components/public/contact/ContactCTA.jsx#L186) |
| `tracking-[-0.04em]` | [client/src/pages/Login.jsx:243](../../client/src/pages/Login.jsx#L243) |
| `tracking-[-0.055em]` | [client/src/components/public/contact/ContactForm.jsx:433](../../client/src/components/public/contact/ContactForm.jsx#L433) |
| `tracking-[-0.05em]` | [client/src/pages/Services.jsx:205](../../client/src/pages/Services.jsx#L205) |
| `tracking-[-0.065em]` | [client/src/pages/Login.jsx:171](../../client/src/pages/Login.jsx#L171) |
| `tracking-[-0.06em]` | [client/src/components/public/about/AboutImpact.jsx:22](../../client/src/components/public/about/AboutImpact.jsx#L22) |
| `tracking-[-0.075em]` | [client/src/components/public/PublicHero.jsx:110](../../client/src/components/public/PublicHero.jsx#L110) |
| `tracking-[-0.07em]` | [client/src/pages/Services.jsx:314](../../client/src/pages/Services.jsx#L314) |
| `tracking-[0.11em]` | [client/src/components/public/contact/ContactCTA.jsx:159](../../client/src/components/public/contact/ContactCTA.jsx#L159) |
| `tracking-[0.12em]` | [client/src/pages/NewOrder.jsx:1732](../../client/src/pages/NewOrder.jsx#L1732) |
| `tracking-[0.13em]` | [client/src/components/public/about/AboutImpact.jsx:39](../../client/src/components/public/about/AboutImpact.jsx#L39) |
| `tracking-[0.14em]` | [client/src/pages/NewOrder.jsx:4835](../../client/src/pages/NewOrder.jsx#L4835) |
| `tracking-[0.15em]` | [client/src/pages/OrderDetails.jsx:479](../../client/src/pages/OrderDetails.jsx#L479) |
| `tracking-[0.16em]` | [client/src/components/OrderItemsOverview.jsx:57](../../client/src/components/OrderItemsOverview.jsx#L57) |
| `tracking-[0.17em]` | [client/src/pages/Services.jsx:215](../../client/src/pages/Services.jsx#L215) |
| `tracking-[0.18em]` | [client/src/components/OnlineOnlyRoute.jsx:11](../../client/src/components/OnlineOnlyRoute.jsx#L11) |
| `tracking-[0.22em]` | [client/src/pages/Login.jsx:228](../../client/src/pages/Login.jsx#L228) |
| `tracking-[0.24em]` | [client/src/components/public/PublicHero.jsx:91](../../client/src/components/public/PublicHero.jsx#L91) |
| `tracking-[0.25em]` | [client/src/pages/admin/CodManagement.jsx:1207](../../client/src/pages/admin/CodManagement.jsx#L1207) |
| `tracking-[0.2em]` | [client/src/components/AssignedPaymentPins.jsx:27](../../client/src/components/AssignedPaymentPins.jsx#L27) |
| `tracking-[0.3em]` | [client/src/components/OrderPaymentPinActions.jsx:47](../../client/src/components/OrderPaymentPinActions.jsx#L47) |
| `tracking-tight` | [client/src/components/OnlineOnlyRoute.jsx:14](../../client/src/components/OnlineOnlyRoute.jsx#L14) |
| `tracking-wide` | [client/src/components/OrderItemsOverview.jsx:154](../../client/src/components/OrderItemsOverview.jsx#L154) |
