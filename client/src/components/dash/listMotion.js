// After a page change in a long list: bring the list's top into view and let the new rows settle in.
const reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function showPage(id) {
  const list = document.getElementById(id);
  if (!list) return;
  const top = list.getBoundingClientRect().top;
  // Above the visible area: above the window, or above the content area when that is what scrolls.
  const visibleTop = Math.max(0, document.getElementById("hub-main")?.getBoundingClientRect().top ?? 0);
  if (top < visibleTop || top > window.innerHeight * 0.6) list.scrollIntoView({ block: "start", behavior: reduce() ? "auto" : "smooth" });
  if (reduce()) return;
  requestAnimationFrame(() => list.animate(
    [{ opacity: 0.25, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }],
    { duration: 240, easing: "cubic-bezier(0.2, 0, 0, 1)" },
  ));
}
