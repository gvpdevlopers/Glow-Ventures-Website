# Visual direction and proposed design system

28 November 2026 · Proposal for review, not application code

## Direction: Connected by design

The story is coordination: marketing, search, content and the website should feel like one system. A single interwoven ribbon sculpture makes that idea tangible. Its silver, white and slate materials sit inside the dashboard's existing neutral identity. It is not an illustration of guaranteed business outcomes.

Use a confident, quiet editorial composition: large type, wide margins, asymmetry, slender rules and purposeful diagrams. Four service rows replace a generic card grid. A process sequence carries the scroll narrative. The Home tagline is the only dark section; the final CTA and footer remain light.

Avoid new accent palettes, green from earlier concepts, stock office photography, noisy particles, generic icon grids, cursor replacement, excessive blur, fake metrics and decorative 3D scattered across every section.

## Proposed colors

These retain the main dashboard's documented values. They are design specifications, not changes to its tokens.

| Role | HEX | Proposed use |
| --- | --- | --- |
| Main background | #F7F7F8 | Quiet page canvas |
| Surface | #FFFFFF | Reading sections, fields, navigation |
| Primary text | #18181B | Headings and strong copy |
| Body text | #52525B | Longer descriptions |
| Muted text | #71717A | Supporting labels, subject to contrast checks |
| Primary action | #334155 | Consultation buttons and selected states |
| Action hover | #1E293B | Pointer/focus emphasis |
| Border | #E5E7EB | Section rules and subtle separation |
| Secondary action text | #475569 | Outlined/text actions |
| Secondary border | #E2E8F0 | Secondary controls |
| Tagline background | #18181B | Home's one dark section |
| Tagline foreground | #FFFFFF | Brand statement |

Silver and chalk-white are material directions for the sculpture, not new semantic UI colors. Existing dashboard success/warning/error colors remain contextual to real states; they should not become marketing decoration. Primary and secondary buttons are solid-color proposals; metallic highlights visible in generated button previews are not part of the specification.

## Typography

Propose **Inter** for continuity with the dashboard's requested font. Use display optical sizing for large headlines and text sizing for paragraphs if the selected font files support it. No second typeface is needed at this stage. The [official Inter site](https://rsms.me/inter/) identifies the family as open source under SIL OFL 1.1; retain its license if distributed later.

| Style | Desktop study | Tablet study | Mobile study | Weight / line height |
| --- | --- | --- | --- | --- |
| Hero H1 | 104–120 px | 76–88 px | 52–60 px | 600 / 0.98–1.02 |
| Major section H2 | 56–72 px | 44–56 px | 34–42 px | 600 / 1.05–1.12 |
| Tagline | 80–112 px | 64–80 px | 40–48 px | 600 / 1.02 |
| Service names | 30–40 px | 28–34 px | 26–30 px | 600 / 1.15 |
| H3 / benefit title | 24–30 px | 22–26 px | 22–24 px | 600 / 1.2 |
| Lead paragraph | 18–20 px | 18 px | 17–18 px | 400 / 1.55–1.65 |
| Body | 16–18 px | 16–18 px | 16 px | 400 / 1.6 |
| Navigation / button | 14–16 px | 14–16 px | 15–16 px | 500–600 / 1.3 |
| Eyebrow | 11–12 px | 11–12 px | 11–12 px | 600 / 1.4 |

Headline tracking target −0.045em to −0.06em; body normal; eyebrow +0.12em to +0.18em. Avoid extremely tight letters that close up at mobile sizes. H1 and H2 use 600 consistently in this proposal. Exactly one H1 per future page; the Home H1 is the user's exact “Be seen. Be found. Be chosen.”

At 390px, keep each H1 phrase intact if it fits with actual font metrics; reduce within the proposed range before accepting a fourth line. Long H2s wrap naturally. No paragraph should depend on the 3D canvas or be baked into an image.

## Spacing and grid

| Item | Desktop | Tablet | Mobile |
| --- | --- | --- | --- |
| Reference artboard | 1440px | 768px | 390px; also inspect 320px |
| Content width | Up to 1328px | Viewport minus gutters | Viewport minus gutters |
| Side gutter | 48–64px | 32px | 20–24px |
| Layout columns | 12, with 24–32px gaps | 8 | 4 |
| Section space | 120–160px | 88–112px | 64–88px |
| Heading-to-body gap | 24–32px | 24px | 20–24px |
| Header height | 88px | 76px | 72px |
| Primary target | At least 48px tall | At least 48px | At least 48px |

Working spacing scale: 4, 8, 12, 16, 24, 32, 48, 64, 88, 120, 160px. These are proposals to refine against final typesetting, not rigid values for every element.

## Controls and surfaces

- **Primary:** slate fill, white text, 10–12px corner radius, 48–52px height; arrow with a small 2px movement on hover. Do not move the entire target away from the pointer.
- **Secondary:** white/transparent with slate text and a subtle border, or an underlined text link where the main CTA needs priority.
- **Focus:** visible 2px high-contrast outline with separation from the control; never substitute subtle hover opacity for keyboard focus.
- **Capsule navigation:** the only strongly pill-shaped primary container. Selected Home uses a quiet inset fill and dot; do not use dots as the only active cue.
- **Fields:** persistent label, 48–52px height, 12px radius, 16px text, visible help/error line. Required and optional status must be textual.
- **Rows:** separators and spacing instead of repeated floating cards. Hover may highlight the row without changing its layout.
- **Footer:** white/light gray, same margins, actual logo, four compact information columns, copyright and legal links.

## Responsive decisions

Desktop: text occupies roughly 45% and sculpture 55% of the hero. The exact preferred split is grounded in the user's liked image, rather than adopted as a default agency pattern. Sculpture never sits behind copy.

Tablet: logo + Menu; heading/description above the artwork or in a conservative 60/40 split only if text remains comfortable. All navigation remains reachable.

Mobile: logo + Menu, headline, wrapping discipline labels, paragraph, full-width consultation CTA, secondary action, then a compact static sculpture. The labels must wrap into two lines if needed. The clipping visible at the right edge of the generated mobile label strip is a preview defect, not an approved behavior.

Process becomes a normal four-step vertical list on small screens and for reduced motion. Services become numbered text blocks with a single clear action each. Stats become 2×2 at typical mobile width and one column if necessary. Footer columns stack with visible labels; do not hide important links in decorative hover-only treatments.

## Accessibility and performance design targets

Target WCAG AA text contrast (4.5:1 normal, 3:1 large), visible focus and 44px minimum interactive target dimensions. Verify actual states and composited colors later; no contrast audit or browser QA has been performed on these images.

Respect reduced motion: static hero artwork, no parallax/pinning/count-up, all text present. No scroll hijacking or hidden content that requires an animation to complete. Keep decorative models and diagrams out of the reading order. Proposed loading and budget targets appear in the asset plan; they are not achieved measurements.
