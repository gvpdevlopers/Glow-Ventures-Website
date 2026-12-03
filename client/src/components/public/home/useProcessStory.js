import { useCallback, useEffect, useState } from "react";

const storyQuery = "(min-width: 768px) and (prefers-reduced-motion: no-preference)";
const headerHeight = 75;

/** Native scrolling, with React updates only when the selected discipline changes. */
export default function useProcessStory(sectionRef) {
  const [story, setStory] = useState(() => ({ active: 0, enhanced: typeof window !== "undefined" && matchMedia(storyQuery).matches }));
  useEffect(() => {
    const section = sectionRef.current;
    const media = matchMedia(storyQuery);
    let frame = 0, visible = false;
    const paint = () => {
      frame = 0;
      const enhanced = media.matches;
      let active = 0;
      if (enhanced) {
        const bounds = section.getBoundingClientRect();
        const runway = Math.max(1, bounds.height - section.querySelector(".process-story-stage").offsetHeight);
        const progress = Math.max(0, Math.min(1, (headerHeight - bounds.top) / runway));
        active = Math.min(3, Math.floor(progress * 4));
      }
      setStory(previous => previous.active === active && previous.enhanced === enhanced ? previous : { active, enhanced });
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(paint); };
    const scroll = () => { if (visible && media.matches) schedule(); };
    const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) schedule(); });
    const sizing = new ResizeObserver(schedule);
    visibility.observe(section); sizing.observe(section);
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    media.addEventListener("change", schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame); visibility.disconnect(); sizing.disconnect();
      window.removeEventListener("scroll", scroll); window.removeEventListener("resize", schedule);
      media.removeEventListener("change", schedule);
    };
  }, [sectionRef]);

  const select = useCallback(index => {
    const section = sectionRef.current;
    if (!section || !matchMedia(storyQuery).matches) return;
    const bounds = section.getBoundingClientRect();
    const runway = bounds.height - section.querySelector(".process-story-stage").offsetHeight;
    window.scrollTo({ top: scrollY + bounds.top - headerHeight + runway * ((index + .2) / 4), behavior: "smooth" });
  }, [sectionRef]);
  return { ...story, select };
}
