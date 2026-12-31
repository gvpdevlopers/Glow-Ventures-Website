import { useEffect, useRef, useState } from "react";

/** "Updated just now", "Updated 4 min ago", or "Updated at 3:05 pm". */
export function updatedLabel(at, now) {
  const minutes = Math.floor((now - at) / 60000);
  if (minutes < 1) return "Updated just now";
  if (minutes < 60) return `Updated ${minutes} min ago`;
  return `Updated at ${new Date(at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }).toLowerCase()}`;
}

/**
 * The state behind every "Updated …" line (hub, Ranking, CTR, SMM Support).
 * Returns the line's text and `refresh`, which runs `onRefresh` now.
 * With `auto`, it also refreshes when you come back to the tab (after 20 s away) and every minute
 * while the tab is visible, never while a dialog is open. Use `auto` only where `onRefresh` keeps
 * the data on screen; a refresh that blanks the page should stay a click.
 */
export default function useUpdated({ onRefresh, busy = false, auto = false }) {
  const [updatedAt, setUpdatedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  // When a refresh finishes, that moment becomes "Updated just now".
  useEffect(() => {
    if (busy) return undefined;
    const timer = setTimeout(() => { const time = Date.now(); setUpdatedAt(time); setNow(time); }, 0);
    return () => clearTimeout(timer);
  }, [busy]);
  const latest = useRef({ onRefresh, busy, updatedAt });
  useEffect(() => { latest.current = { onRefresh, busy, updatedAt }; });
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 30000);
    if (!auto) return () => clearInterval(tick);
    const refresh = (minAge) => {
      const { onRefresh: run, busy: running, updatedAt: at } = latest.current;
      if (running || document.visibilityState !== "visible" || document.querySelector("dialog[open], [role=dialog][aria-modal=true]")) return;
      if (Date.now() - at < minAge) return;
      setUpdatedAt(Date.now());
      run?.();
    };
    const onReturn = () => refresh(20000);
    const every = setInterval(() => refresh(55000), 60000);
    window.addEventListener("focus", onReturn);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      clearInterval(tick); clearInterval(every);
      window.removeEventListener("focus", onReturn);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, [auto]);
  const refresh = () => { const time = Date.now(); setUpdatedAt(time); setNow(time); onRefresh?.(); };
  return { label: busy ? "Updating…" : updatedLabel(updatedAt, now), refresh };
}
