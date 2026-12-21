// Module screens run in frames, and a key pressed inside a frame never reaches the hub page.
// This passes the quick-jump shortcut (⌘K / Ctrl K) up so the hub can open its search.
// The frames share the hub's address, so the message is sent to and checked against that origin.
let started = false;

export function forwardHubShortcut() {
  if (started || window.parent === window) return;
  started = true;
  window.addEventListener("keydown", (event) => {
    if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return;
    event.preventDefault();
    window.parent.postMessage({ type: "glow:jump" }, window.location.origin);
  }, true);
}
