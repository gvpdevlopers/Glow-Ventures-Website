import { flushSync } from "react-dom";

// Row to page: opening a record moves the row's title into the new page's header (View Transitions).
// Without them, or with Reduce motion on, it is a normal navigation.

export const RECORD_TITLE = "record-title";

const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// The page can suspend for a moment (lazy code); wait briefly for its header so the title has
// somewhere to land. Timers, not frames: rendering is paused while the transition waits.
const waitForTarget = (ms) => new Promise((resolve) => {
  const end = performance.now() + ms;
  const tick = () => (document.querySelector("[data-record-target]") || performance.now() > end ? resolve() : setTimeout(tick, 16));
  tick();
});

/** Click handler for a link that opens a record. title is shown in the new page's header at once. */
export function openRecord(event, navigate, to, title) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const go = () => navigate(to, title ? { state: { recordTitle: title } } : undefined);
  if (typeof document.startViewTransition !== "function" || reduced()) { go(); return; }
  // The title: inside the link, else inside its row (a link laid over a card), else the link itself.
  const link = event.currentTarget;
  const source = link.querySelector("[data-record-title]") || link.closest("[data-record-row]")?.querySelector("[data-record-title]") || link;
  source.style.viewTransitionName = RECORD_TITLE;
  const transition = document.startViewTransition(async () => {
    source.style.viewTransitionName = "";
    flushSync(go);
    await waitForTarget(300);
  });
  transition.finished.finally(() => { source.style.viewTransitionName = ""; });
}
