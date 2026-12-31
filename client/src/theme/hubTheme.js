import { useEffect, useSyncExternalStore } from "react";

// The dashboard theme: "light", "dark" or "system" (follow the device). It applies only while a
// dashboard layout is mounted, so the public site and the sign-in page always stay light.
// SMM Support, CTR Monitor and Cash Book run in frames on the same address and read the same key.
export const THEME_KEY = "glow.theme";
const PREFS = ["light", "dark", "system"];
const media = () => window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set();
let active = 0;

const read = () => {
  try { const value = localStorage.getItem(THEME_KEY); return PREFS.includes(value) ? value : "system"; } catch { return "system"; }
};
export const resolveTheme = (pref) => (pref === "system" ? (media().matches ? "dark" : "light") : pref);

// Same address test as the inline script in index.html, so the first paint and React agree.
export const DASHBOARD_PATH = /^\/(hub|admin|staff|dashboard|m)(\/|$)/;
// The public site's light page, and the dashboards' ink top bar in each theme (styles/hub-brand.css).
const PUBLIC_COLOR = "#f7f7f8";
const META_COLOR = { light: "#141414", dark: "#1c1c1f" };
const apply = () => {
  const root = document.documentElement;
  const inDashboard = active || DASHBOARD_PATH.test(window.location.pathname);
  const theme = inDashboard ? resolveTheme(read()) : "light";
  if (inDashboard) root.dataset.theme = theme; else delete root.dataset.theme;
  // The phone's browser bar matches what is behind it: the ink top bar on the dashboards.
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", inDashboard ? META_COLOR[theme] : PUBLIC_COLOR);
};
const notify = () => { apply(); listeners.forEach((listener) => listener()); };

// Module frames (same address) normally hear the change a moment later through the storage event.
// Handing them that event now lets them switch inside the same transition as the page around them.
const syncFrames = () => {
  document.querySelectorAll("iframe").forEach((frame) => {
    try {
      const win = frame.contentWindow;
      if (win && win.location.origin === window.location.origin) win.dispatchEvent(new win.StorageEvent("storage", { key: THEME_KEY }));
    } catch { /* another address: it follows on its own */ }
  });
};

/**
 * Saves the theme preference and applies it. With `origin` ({ x, y } in the viewport, usually the
 * toggle button's centre) the new theme fills outward from that point; otherwise it cross-fades.
 */
export function setThemePreference(pref, origin) {
  if (!PREFS.includes(pref)) return;
  try { localStorage.setItem(THEME_KEY, pref); } catch { /* private mode: still applies for this visit */ }
  const update = () => { notify(); syncFrames(); };
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !document.startViewTransition) { update(); return; }
  const root = document.documentElement;
  if (!origin) { document.startViewTransition(update); return; }
  root.classList.add("theme-reveal");
  const transition = document.startViewTransition(update);
  transition.ready.then(() => {
    const { x, y } = origin;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: 620, easing: "cubic-bezier(0.65, 0, 0.35, 1)", pseudoElement: "::view-transition-new(root)" },
    );
  }).catch(() => {});
  transition.finished.finally(() => root.classList.remove("theme-reveal"));
}

const subscribe = (listener) => {
  listeners.add(listener);
  const system = media();
  const onSystem = () => { if (read() === "system") notify(); };
  const onStorage = (event) => { if (event.key === THEME_KEY) notify(); };
  system.addEventListener("change", onSystem);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    system.removeEventListener("change", onSystem);
    window.removeEventListener("storage", onStorage);
  };
};
const snapshot = () => `${read()}:${resolveTheme(read())}`;

/** Current preference and the theme it resolves to. */
export function useThemePreference() {
  const value = useSyncExternalStore(subscribe, snapshot, () => "system:light");
  const [preference, theme] = value.split(":");
  return { preference, theme, setPreference: setThemePreference };
}

/** Turns the dashboard theme on for as long as the calling layout is mounted. */
export function useDashboardTheme() {
  useEffect(() => {
    active += 1;
    apply();
    return () => { active -= 1; apply(); };
  }, []);
}

/** Re-checks the theme on every route change (a signed-out visitor sent to /login stays light). */
export function useThemeRouteSync(pathname) {
  useEffect(() => { apply(); }, [pathname]);
}
