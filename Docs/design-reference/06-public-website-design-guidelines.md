> Source audit, 26 November 2026. Main checkout: `C:\Users\ADMIN\OneDrive\Desktop\content-dashboard`; HEAD `920c483` at inspection. This documents the current main theme after its reverts, not the separate redesign or earlier green reference images. Application/environment files were not changed. No production database, payment transaction or authenticated browser session was inspected. Implemented means present in source, not proven deployed. Responsive/accessibility observations require browser verification.

# Public website design guidelines

## Existing decisions — preserve

Current light dashboard uses #f7f7f8 page, #ffffff cards, #18181b primary text, #52525b body, #71717a muted, #e5e7eb borders. Main action #334155→hover #1e293b; secondary white with #475569 text/#e2e8f0 border. Zinc active navigation, semantic status colors, restrained shadows and rounded controls make the system recognizable. No forest-green corporate primary exists in this inspected baseline. Earlier reference images are not current source authority.

Inter/system sans is requested without a font load. Dashboard headings commonly500, public hero600 and shared public h2 700; no global h2=600 convention. Native-dialog/select/payment/resource patterns already offer reusable interaction conventions. PublicHero/Section/Reveal/Stagger/PublicButton supply a more spacious public layer. Exact values/source: [01](01-design-system.md).

[client/src/index.css:325](../../client/src/index.css#L325); [client/src/styles/dashboard.css:83](../../client/src/styles/dashboard.css#L83); [client/src/components/public/PublicHero.jsx:91](../../client/src/components/public/PublicHero.jsx#L91); [client/src/components/public/SectionHeading.jsx:19](../../client/src/components/public/SectionHeading.jsx#L19)

## Recommendations — future work, not implemented

### Shared foundations

1. Name current slate actions, neutral surfaces/text and status colors in a shared token contract. Preserve exact values first; resolve Tailwind OKLCH versus similar CSS-hex differences deliberately.
2. Confirm intended font delivery/licensing, then load it consistently if approved. Keep current sans character and document hierarchy. Future weight changes are explicit design decisions, not audit facts.
3. Reuse complete button/form/select/dialog state sets: rest, hover, focus, active, busy, disabled, invalid and success. Preserve keyboard behavior/focus restoration. Links navigate; buttons act/submit.
4. Extract small proven visual primitives. Keep long NewOrder/service-editor business logic and backend authorization separate from shared styling.

### Public expression within the existing identity

Create distinction through whitespace, confident fluid type, section rhythm, authentic work imagery and the existing logo. Slate controls connect the spacious public pages with the operational dashboard. Restrained linework/rings or existing code graphics can support content, with reduced-motion alternatives. Real portfolio/case-study results need approved assets and evidence; do not invent counters/testimonials.

Public primary actions should explain destination: explore services, start enquiry, enter client platform. Starting prices should come from current authorized catalog/owner-approved copy and not imply guaranteed final quotes. Configure/login transitions should explain the client workspace flow. Contact success should promise only the implemented enquiry process, not unimplemented automated email delivery.

### Keep dashboard details contextual

Dense admin tables, complex pricing editors, PIN/payment controls, internal notes, archive semantics and account permissions do not belong in public marketing sections. Blue/violet service-choice accents and status hues are contextual UI, not competing marketing primaries. Public and dashboard can share identity without sharing density or exposing internal enums as customer copy.

### Minor improvements

Resolve intended service-creation availability, client account keyboard access, drawer focus/scroll behavior and mobile recent-order display risk. Verify contrast/heading hierarchy/error associations/status announcements, deliver intended font, reserve image dimensions and inspect logo crop. Preserve reduced-motion behavior and prefer explicit transition properties. Correct favicon MIME, verify PWA policy route/deep links and consider scoped public route metadata. Add appropriate unsaved-edit protection and clarify invoice URL/employee order-scope copy.

These are proposals based on [05](05-assets-and-responsive-audit.md). The [Web Interface Guidelines](https://raw.githubusercontent.com/vercel-labs/web-interface-guidelines/main/command.md) provide a supplementary interaction/accessibility checklist, not a new palette or test certificate.

## Consistency rules

| Do | Avoid |
| --- | --- |
| Preserve neutral/slate surfaces, controls and actual logo. | Substituting the rejected green theme as current identity. |
| Use status hue with text/icon meaning. | Color-only states or arbitrary status colors as brand decoration. |
| Public spaciousness, dashboard task efficiency. | Marketing pages built from dense operational tables. |
| Share accessible interaction/state sets. | Changing resting appearance while losing focus/invalid/disabled behavior. |
| Distinguish current facts from future recommendations. | Inventing uploads/refunds/notifications/assigned-only order access. |
| Verify rendered pages and public claims. | Treating source breakpoints/hard-coded metrics as deployed proof. |


## Suggested adoption sequence

Agree current baseline and font/logo → shared token/control contract → one later public page and one dashboard reference screen → role/keyboard/responsive/reduced-motion verification → expand. Preserve functionality and authorization throughout. This audit performs none of that implementation.
