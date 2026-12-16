import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import PublicApp from "./App.public";
import "./index.css";

const container = document.getElementById("root");
const app = (
  <StrictMode>
    <BrowserRouter>
      <PublicApp />
    </BrowserRouter>
  </StrictMode>
);

// Pages are prerendered at build time (scripts/prerender-public.mjs). Hydrate that markup only
// when it was rendered for this URL: a host that answers every path with the home page, or the
// service worker's empty shell, falls back to a normal client render.
const normalise = path => (path.length > 1 ? path.replace(/\/+$/, "") : path);
const prerendered = container.dataset.prerendered;
if (prerendered && normalise(prerendered) === normalise(location.pathname)) {
  hydrateRoot(container, app);
} else {
  container.replaceChildren();
  createRoot(container).render(app);
}
