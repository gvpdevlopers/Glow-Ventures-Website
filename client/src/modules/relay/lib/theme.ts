import { create } from "zustand";

export type Theme = "light" | "dark";

// SMM Support runs in a frame on the Glow Hub's address, so it follows the hub's theme
// setting ("glow.theme": light, dark or system) and hears it change via the storage event.
// The hub's top bar is the only theme switch; this module has none of its own.
const KEY = "glow.theme";
const media = () => window.matchMedia("(prefers-color-scheme: dark)");

function hubTheme(): Theme {
  let pref = "system";
  try { pref = localStorage.getItem(KEY) || "system"; } catch { /* storage blocked: follow the device */ }
  return pref === "dark" || (pref !== "light" && media().matches) ? "dark" : "light";
}

export function applyTheme(theme: Theme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.classList.toggle("light", theme === "light");
  root.style.colorScheme = theme;
}

export const useTheme = create<{ theme: Theme }>()(() => ({ theme: hubTheme() }));

const sync = () => {
  const theme = hubTheme();
  applyTheme(theme);
  useTheme.setState({ theme });
};
sync();
window.addEventListener("storage", (event) => { if (event.key === KEY) sync(); });
media().addEventListener("change", sync);
