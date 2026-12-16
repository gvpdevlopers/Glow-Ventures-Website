import { useEffect } from "react";

const MAGNETIC = ".public-page .gv-icon-button, .public-page [data-magnetic]";
const EASE = "cubic-bezier(.22, 1, .36, 1)";

/**
 * Desktop pointer effects for the whole public site, from one delegated listener:
 * - buttons lean a few pixels toward the cursor (magnetic);
 * - work images report the cursor position so the "View case" disc can follow it.
 * Mouse only, and off when the visitor prefers reduced motion.
 */
export default function usePointerFx() {
  useEffect(() => {
    const fine = matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    if (!fine.matches || reduced.matches) return undefined;

    let frame = 0, last = null, magnet = null;
    const release = element => element.animate({ translate: "0px 0px" }, { duration: 500, easing: EASE, fill: "forwards" });
    const apply = () => {
      frame = 0;
      const event = last;
      const target = event.target instanceof Element ? event.target : null;
      const button = target?.closest(MAGNETIC) || null;
      if (magnet && magnet !== button) { release(magnet); magnet = null; }
      if (button) {
        const box = button.getBoundingClientRect();
        const x = (event.clientX - (box.left + box.width / 2)) / box.width;
        const y = (event.clientY - (box.top + box.height / 2)) / box.height;
        button.animate({ translate: `${(x * 10).toFixed(2)}px ${(y * 8).toFixed(2)}px` }, { duration: 300, easing: EASE, fill: "forwards" });
        magnet = button;
      }
      const media = target?.closest(".gw-case__media");
      if (media) {
        const box = media.getBoundingClientRect();
        media.style.setProperty("--cx", `${(event.clientX - box.left).toFixed(1)}px`);
        media.style.setProperty("--cy", `${(event.clientY - box.top).toFixed(1)}px`);
      }
    };
    const move = event => {
      if (event.pointerType !== "mouse") return;
      last = event;
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const leave = () => { if (magnet) { release(magnet); magnet = null; } };
    document.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      leave();
    };
  }, []);
}
