// Helpers the HR editors share (see editorKit.jsx for the components).

let lastKey = 0;
/** A key for an item in an editor's copy, so fields keep focus while items move. */
export const newKey = (prefix = "hr") => `${prefix}${(lastKey += 1)}`;

export const move = (items, from, to) => {
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

// After React has drawn the change, put the cursor where the person will work next.
export const focusSoon = (id) => requestAnimationFrame(() => document.getElementById(id)?.focus());

export const formatWhen = (value) => new Date(value).toLocaleString("en-IN", {
  day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata",
});

export const inputClass = "hr-input mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm leading-6 text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100 disabled:bg-zinc-50 disabled:text-zinc-600";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Call just before a change that moves cards (a move, a removal or an undo). Once React
 * has drawn it, every card marked `data-glide` slides from where it was to where it is.
 */
export const glide = () => {
  if (reducedMotion()) return;
  const cards = () => document.querySelectorAll("[data-glide]");
  const before = new Map([...cards()].map((card) => [card.dataset.glide, card.getBoundingClientRect().top]));
  requestAnimationFrame(() => cards().forEach((card) => {
    const top = before.get(card.dataset.glide);
    if (top === undefined) return;
    const shift = top - card.getBoundingClientRect().top;
    if (Math.abs(shift) > 1) card.animate([{ transform: `translateY(${shift}px)` }, { transform: "none" }], { duration: 280, easing: "cubic-bezier(0.2, 0, 0, 1)" });
  }));
};
