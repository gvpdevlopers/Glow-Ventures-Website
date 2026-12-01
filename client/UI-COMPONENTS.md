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
