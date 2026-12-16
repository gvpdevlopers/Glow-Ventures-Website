import { useEffect } from "react";

// One observer for the whole site: section headings rise out of a soft blur, eyebrows slide in,
// photos open from a cropped frame. Add `data-reveal` to opt any other element in.
const SELECTOR = [
  "main h2:not(.gv-sr-only):not(#glow-statement-title)",
  "main .gv-eyebrow",
  "main .gv-lead",
  "main .gv-photo",
  "main [data-reveal]",
].join(",");

export default function useScrollReveal(routeKey) {
  useEffect(() => {
    const root = document.documentElement;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches || !("IntersectionObserver" in window)) return undefined;
    root.classList.add("gv-motion");

    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-in");
        observer.unobserve(entry.target);
      }
    }, { rootMargin: "0px 0px -6% 0px", threshold: .1 });

    const seen = new WeakSet();
    const scan = () => {
      for (const element of document.querySelectorAll(SELECTOR)) {
        if (seen.has(element)) continue;
        seen.add(element);
        // Heroes run their own entrance, and anything above the fold on load should not blink.
        if (element.closest(".gv-page-hero, .gh-hero")) continue;
        element.classList.add("gx-r");
        observer.observe(element);
      }
    };
    scan();
    const main = document.getElementById("site-main");
    // Only rescan when real elements arrive (lazy sections, route content), at most once a frame.
    // Text-only changes such as the counting stats are ignored.
    let frame = 0;
    const mutations = new MutationObserver(records => {
      if (frame || !records.some(record => [...record.addedNodes].some(node => node.nodeType === 1))) return;
      frame = requestAnimationFrame(() => { frame = 0; scan(); });
    });
    if (main) mutations.observe(main, { childList: true, subtree: true });
    const stop = () => { if (motion.matches) { root.classList.remove("gv-motion"); observer.disconnect(); } };
    motion.addEventListener("change", stop);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); mutations.disconnect(); motion.removeEventListener("change", stop); };
  }, [routeKey]);
}
