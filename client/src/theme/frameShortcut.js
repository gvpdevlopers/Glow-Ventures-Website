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

// A dialog inside a frame can only dim the frame. This tells the hub when one is open, so the hub
// dims its sidebar and top bar to match and the whole screen reads as one modal layer.
const MODAL = 'dialog:modal, [aria-modal="true"], [role="dialog"][data-state="open"]:not([data-glow-popover]), [role="alertdialog"][data-state="open"]';
let reporting = false;

function modalOpen() {
  let nodes;
  try { nodes = document.querySelectorAll(MODAL); } catch { nodes = document.querySelectorAll(MODAL.replace("dialog:modal, ", "dialog[open], ")); }
  return [...nodes].some((node) => node.getAttribute("aria-modal") !== "false" && node.getClientRects().length > 0);
}

export function reportFrameModals() {
  if (reporting || window.parent === window) return;
  reporting = true;
  let last = false, frame = 0;
  const send = (open) => { last = open; window.parent.postMessage({ type: "glow:modal", open }, window.location.origin); };
  const check = () => { frame = 0; const open = modalOpen(); if (open !== last) send(open); };
  new MutationObserver(() => { if (!frame) frame = requestAnimationFrame(check); })
    .observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["open", "data-state", "aria-modal", "class", "hidden", "style"] });
  window.addEventListener("pagehide", () => { if (last) send(false); });
}
