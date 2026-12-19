import { lazy, Suspense, useEffect, useState } from "react";

const SiteServices = lazy(() => import("./SiteServices"));

/** Keeps the toast and offline/update code out of the first download: it loads once the page is idle. */
export default function DeferredSiteServices() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let idle = 0, timer = 0;
    const start = () => {
      if (window.requestIdleCallback) idle = window.requestIdleCallback(() => setReady(true), { timeout: 4000 });
      else timer = window.setTimeout(() => setReady(true), 1500);
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      window.removeEventListener("load", start);
      if (idle) window.cancelIdleCallback(idle);
      window.clearTimeout(timer);
    };
  }, []);
  return ready ? <Suspense fallback={null}><SiteServices /></Suspense> : null;
}
