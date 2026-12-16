import { StrictMode } from "react";
import { prerender } from "react-dom/static";
import { StaticRouter } from "react-router";
import PublicApp from "./App.public";

// Build-time only: renders one public route to HTML so the first paint does not wait for JavaScript.
// `prerender` waits for every lazy route and Suspense boundary, so the output is the complete page.
// A huge progressiveChunkSize stops React from outlining large boundaries: the page stays inline,
// so the browser never paints the loading fallback first.
const options = { progressiveChunkSize: Number.MAX_SAFE_INTEGER };

// Node has a global `navigator` without `onLine`, which would prerender the offline banner.
// Prerendered pages describe the normal, online state.
if (globalThis.navigator && typeof globalThis.navigator.onLine !== "boolean") {
  Object.defineProperty(globalThis.navigator, "onLine", { value: true, configurable: true });
}
export async function render(url) {
  // The first pass resolves the lazy route modules; the second then renders them inline instead
  // of as deferred chunks that need a script to move into place.
  await prerender(page(url), options).then(({ prelude }) => new Response(prelude).arrayBuffer());
  const { prelude } = await prerender(page(url), options);
  return new Response(prelude).text();
}

function page(url) {
  return (
    <StrictMode>
      <StaticRouter location={url}>
        <PublicApp />
      </StaticRouter>
    </StrictMode>
  );
}
