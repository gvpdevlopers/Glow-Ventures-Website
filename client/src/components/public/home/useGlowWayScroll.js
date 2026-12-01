import { useEffect } from "react";

/** Scroll-linked text only: one scheduled paint per scroll, none while idle. */
export default function useGlowWayScroll(sectionRef, descriptionRef) {
  useEffect(() => {
    const section = sectionRef.current, description = descriptionRef.current;
    const media = matchMedia("(min-width: 1024px) and (prefers-reduced-motion: no-preference)");
    let visible = false, frame = 0;
    const reset = () => {
      section.style.removeProperty("--gw-text-progress");
      section.style.removeProperty("--gw-depth");
      section.dataset.scrollText = "false";
    };
    const paint = () => {
      frame = 0;
      if (!media.matches) { reset(); return; }
      const bounds = section.getBoundingClientRect();
      const text = description.getBoundingClientRect();
      const viewport = window.innerHeight;
      const progress = Math.max(0, Math.min(1, (viewport * .88 - text.top) / (viewport * .4)));
      const depth = Math.max(-1, Math.min(1, (viewport * .5 - bounds.top - bounds.height * .5) / viewport)) * 8;
      section.style.setProperty("--gw-text-progress", progress.toFixed(4));
      section.style.setProperty("--gw-depth", `${depth.toFixed(2)}px`);
      section.dataset.scrollText = "true";
    };
    const schedule = () => { if (media.matches && visible && !frame) frame = requestAnimationFrame(paint); };
    const preference = () => { if (!media.matches) { cancelAnimationFrame(frame); frame = 0; reset(); } else if (visible) paint(); };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) paint(); }, { threshold: 0 });
    observer.observe(section);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    media.addEventListener("change", preference);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule); media.removeEventListener("change", preference); reset(); };
  }, [sectionRef, descriptionRef]);
}
