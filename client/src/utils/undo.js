import { toast } from "sonner";

// "Do it, with Undo" instead of "Are you sure?". The screen changes at once; the
// change is only sent once its toast closes (after a few seconds, or when it is
// dismissed). Undo, or Ctrl/⌘ Z while not typing, puts the screen back and sends nothing.
// Leaving the page keeps the timer running (the toast lives in the app shell), and
// closing the tab sends whatever is still waiting.

const DURATION = 6000;
// The toast pauses while hovered or while the tab is hidden; past this it is sent anyway.
const LONGEST_WAIT = 30000;

// A modal dialog makes the rest of the page inert, so while one is open the toast is shown by
// the Toaster inside it (components/Modal.jsx). When the dialog closes, releaseDialogToasts
// moves any toast still waiting back to the page's own Toaster.
export const DIALOG_TOASTER = "in-dialog";

const waiting = new Map(); // toast id -> { send, undo, show, inDialog, key }
// key -> the last send for that item, so a later change to the same item goes after it.
const lastSend = new Map();
let counter = 0;

// Once a change is saved, any row marked data-saved-key="<key>" glows briefly (.hub-saved in hub-theme.css),
// so the person sees which row the toast was about. After the re-render, so it finds the new row.
const flashSaved = (key) => requestAnimationFrame(() => {
  document.querySelectorAll(`[data-saved-key="${CSS.escape(key)}"]`).forEach((row) => {
    row.classList.remove("hub-saved");
    void row.offsetWidth; // restart the animation when the same row saves twice
    row.classList.add("hub-saved");
    row.addEventListener("animationend", () => row.classList.remove("hub-saved"), { once: true });
  });
});

const typing = (element) => element instanceof HTMLElement
  && (element.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName));

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => { [...waiting.values()].forEach((entry) => entry.send()); });
  window.addEventListener("keydown", (event) => {
    if (event.key.toLowerCase() !== "z" || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
    if (!waiting.size || typing(document.activeElement) || event.defaultPrevented) return;
    event.preventDefault();
    const [id, entry] = [...waiting.entries()].pop();
    // Undo first: dismissing the toast fires its onDismiss, which would otherwise send it.
    entry.undo();
    toast.dismiss(id);
  });
}

/**
 * @param message  what happened, in the past tense ("Coupon deleted.")
 * @param commit   async () => sends the change; throw to report a failure
 * @param undo     () => puts the screen back (also called when sending fails)
 * @param failed   (error) => message shown when sending fails (default: the server's message)
 * @param done     (result) => after a successful send, with what commit returned (reload, notify other tabs …)
 * @param key      the item being changed ("task:123"). A second change to the same item sends the first one
 *                 at once (its Undo is gone) and is itself sent only after the first has been saved.
 */
export function withUndo({ key, message, description, commit, undo, failed, done, duration = DURATION }) {
  counter += 1;
  const id = `undo-${counter}`;
  let state = "waiting";
  let fallback = 0;

  if (key) {
    const earlier = [...waiting.entries()].find(([, entry]) => entry.key === key);
    if (earlier) { earlier[1].send(); toast.dismiss(earlier[0]); }
  }
  const after = key ? lastSend.get(key) : undefined;

  const settle = () => { clearTimeout(fallback); waiting.delete(id); };
  const send = async () => {
    if (state !== "waiting") return;
    state = "sending";
    settle();
    const run = (async () => { if (after) await after.catch(() => {}); return commit(); })();
    if (key) {
      lastSend.set(key, run);
      const forget = () => { if (lastSend.get(key) === run) lastSend.delete(key); };
      run.then(forget, forget);
    }
    try {
      const result = await run;
      done?.(result);
      if (key) flashSaved(key);
    } catch (error) {
      undo?.();
      const reason = failed?.(error) || error?.response?.data?.message || error?.message || "It could not be saved.";
      toast.error(`${message.replace(/\.$/, "")} was not saved. ${reason}`);
    }
  };
  const cancel = () => {
    if (state !== "waiting") return;
    state = "undone";
    settle();
    undo?.();
  };

  const show = (toasterId) => toast(message, {
    id, description, duration, toasterId,
    action: { label: "Undo", onClick: cancel },
    onAutoClose: send,
    onDismiss: send,
  });
  const inDialog = Boolean(document.querySelector("dialog[open]"));
  waiting.set(id, { send, undo: cancel, show, inDialog, key });
  fallback = window.setTimeout(send, LONGEST_WAIT);
  show(inDialog ? DIALOG_TOASTER : undefined);
  return { send, cancel };
}

/** After a dialog closes: toasts it was showing move to the page's Toaster, still with Undo. */
export function releaseDialogToasts() {
  if (document.querySelector("dialog[open]")) return;
  waiting.forEach((entry) => {
    if (!entry.inDialog) return;
    entry.inDialog = false;
    entry.show(undefined);
  });
}
