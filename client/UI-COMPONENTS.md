# UI components

The app uses Tailwind CSS v4 in `src/index.css` and Vite's existing Tailwind plugin. Existing JSX pages remain unchanged; new shared primitives can use TypeScript.

- Shared UI: `client/src/components/ui` (the `@/components/ui` import path).
- Shared helpers: `client/src/lib/utils.ts`.
- Component styles: `client/src/styles/button-with-icon.css`.
- The `@` alias resolves to `client/src` in Vite and TypeScript.

`components/ui` is the shadcn convention, keeping reusable primitives separate from page-specific components and allowing the CLI to place future components consistently. No root-level duplicate folder is needed.

## Reuse

```tsx
import { ButtonWithIcon } from "@/components/ui/button-witn-icon";

<ButtonWithIcon onClick={handleAction}>Get started</ButtonWithIcon>
<ButtonWithIcon asChild><Link to="/contact">Let's talk</Link></ButtonWithIcon>
<ButtonWithIcon disabled>Unavailable</ButtonWithIcon>
```

Use `asChild` with exactly one link child. Disabled link variants render a native disabled button, with no destination. Header Login wraps the existing AccountLink, preserving the combined-app route and public-build document navigation.

## Setup / adding components

The typed UI setup and dependencies are installed. Tailwind and Lucide were already configured. To reproduce missing dependencies in another checkout, from `client`:

```sh
npm install @radix-ui/react-slot class-variance-authority clsx tailwind-merge lucide-react
npm install -D typescript @types/react @types/react-dom
npm run typecheck:ui
```

`components.json` is configured manually to preserve the established theme. Future components can be added with `npx shadcn@latest add <component>`. On a fresh unconfigured Vite project use `npx shadcn@latest init`; review generated global styles before adopting them. Do not reinitialize this configured project or overwrite its existing button unless replacing it intentionally.

Official reference: https://ui.shadcn.com/docs/installation/vite


## Homepage spacing and type

`src/styles/main-home.css` owns the homepage roles, scoped to `.public-page--main-home` and `.main-home`. Reuse these variables in section styles rather than adding breakpoint-specific overrides:

- Layout: `--home-gutter`, `--home-content-width`, `--home-section-space`, `--home-content-gap` and `--home-column-gap`.
- Text: `--home-heading-size`, `--home-heading-leading`, `--home-heading-tracking`, `--home-body` and `--home-lead`.
- Cards: `--home-card-title`, `--home-card-leading`, `--home-card-copy-leading`, `--home-card-padding`, `--home-card-radius` and `--home-card-gap`.
- Internal spacing: `--home-space-small`, `--home-space-copy`, `--home-space-action` and `--home-heading-gap`.

The Hero, Glow Way and Final CTA retain their display typography and feature spacing. The enhanced process stage keeps its viewport-aware spacing so the sticky content and controls fit short screens. Sized heading spans must resolve letter/word spacing at their own font size. Keep the existing `--gv-heading-gradient` for monochrome emphasis.

## Homepage motion

Use `HomeReveal` from `src/components/public/home/HomeReveal.jsx` for homepage content entrances. Its shared `HOME_MOTION` profile uses a 780ms desktop reveal, a 500ms compact reveal, a restrained upward offset and short stagger delays. `useHomeMotion` shares one compact-viewport subscription; live reduced-motion changes reveal all content immediately.

Keep one dominant animation per section: retain native scroll scenes for Glow Way, the provider network, client orbit, service deck and process progression. Use `disabled` on a `HomeReveal` inside an already animated desktop scene, then enable it for a static mobile layout. Home 1 uses a CSS sticky footer reveal; footer content entrances stay disabled so the layered surface remains immediately readable. Do not add entrance transforms to the same element that owns hover or scrub transforms.

## Homepage versions and Home 2

`homepage-versions.js` records the four preview labels, URLs and public page titles. `/` remains `MainHome`; `/home-2` renders the isolated `HomeTwo` page; `/home-3` renders the original `Home.jsx`; `/home-4` renders the original `Home2.jsx`. Keep the legacy `Home2.jsx` filename and `.h2-*` shell intact because Main Home supplies its sections through that component.

The new design uses `HomeTwo.jsx`, `home-two.css`, `home-two/HomeTwoNavigation.jsx` and `home-two-navigation.css`. All page styling is scoped to `.gv2-*` or `.public-page--home-two`. It reuses the existing footer, approved original-colour client assets, service routes and `AccountLink` Login handoff. The four-step process uses deliberate, keyboard-accessible tabs instead of pinned scrolling. Entrances reuse `HomeReveal`; client logos and statistics have no continuous motion. Reduced-motion preferences keep content static.


## Home 1 footer reveal

`home-footer-reveal.css` scopes the dark footer and opaque main-content layer to `.public-page--main-home`. The footer stays in document flow and uses `position: sticky` with a bottom inset derived from its own measured height. `useFooterReveal` uses a `ResizeObserver`, never a scroll listener. Tall footers retain header clearance, then scroll naturally so all content stays reachable. A focus handler exposes any keyboard destination covered by the main layer. Reduced-motion and forced-colour preferences restore normal footer flow. Home 2, Home 3 and Home 4 keep their existing footer presentation.
