// For the module screens that run in frames (SMM Support, CTR Monitor). They live on the hub's
// address, so they read the hub's theme setting and hear it change through the storage event.
// Sets html.dark / html.light and data-theme, which both apps' styles already key off.
const KEY = "glow.theme";
const media = () => window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set();

export function frameTheme() {
  let pref = "system";
  try { pref = localStorage.getItem(KEY) || "system"; } catch { /* storage blocked: follow the device */ }
  return pref === "dark" || (pref !== "light" && media().matches) ? "dark" : "light";
}

function apply() {
  const theme = frameTheme();
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.classList.toggle("light", theme === "light");
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  listeners.forEach((listener) => listener(theme));
}

let started = false;
/** Applies the hub theme now and keeps following it. Safe to call more than once. */
export function followHubTheme() {
  apply();
  if (started) return;
  started = true;
  window.addEventListener("storage", (event) => { if (event.key === KEY) apply(); });
  media().addEventListener("change", apply);
}

/** Calls `listener(theme)` whenever the theme changes; returns an unsubscribe function. */
export function onFrameTheme(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
