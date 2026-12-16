import { useCallback, useEffect, useRef, useState } from "react";

const storyQuery = "(min-width: 1024px) and (min-height: 600px) and (prefers-reduced-motion: no-preference)";
const headerHeight = 75;
const clamp = value => Math.max(0, Math.min(1, value));

/** One controller owns scrub progress and manual navigation; no idle render loop. */
export default function useProcessStory(sectionRef) {
  const control = useRef(null);
  const [story, setStory] = useState(() => ({ active: 0, enhanced: typeof window !== "undefined" && matchMedia(storyQuery).matches }));
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const stage = section.querySelector(".process-story-stage");
    const media = matchMedia(storyQuery);
    let frame = 0, visible = false, dirty = true, last = 0;
    let progress = null, target = 0, currentStep = 0, painted = -1;
    let manual = null, manualTimer = 0;

    const commit = (active, enhanced = true) => setStory(previous => previous.active === active && previous.enhanced === enhanced ? previous : { active, enhanced });
    const fill = value => {
      if (Math.abs(value - painted) < .00001) return;
      section.style.setProperty("--process-progress", value.toFixed(5));
      painted = value;
    };
    const clearManual = () => { clearTimeout(manualTimer); manualTimer = 0; manual = null; };
    const read = () => {
      const bounds = section.getBoundingClientRect();
      const runway = Math.max(1, bounds.height - stage.offsetHeight);
      target = clamp((headerHeight - bounds.top) / runway);
      dirty = false;
      return { bounds, runway };
    };
    const paint = time => {
      frame = 0;
      if (!media.matches) {
        clearManual(); progress = null; currentStep = 0; last = 0;
        fill(0); commit(0, false);
        return;
      }
      if (document.hidden) return;
      if (dirty) read();
      if (manual && Math.abs(window.scrollY - manual.top) < 2) clearManual();
      const destination = manual ? manual.progress : target;
      if (progress === null) { progress = destination; currentStep = Math.min(3, Math.floor(progress * 4)); }
      const delta = last ? Math.min(time - last, 64) : 16;
      last = time;
      progress += (destination - progress) * (1 - Math.exp(-delta / 80));
      const settled = Math.abs(destination - progress) < .0002;
      if (settled) progress = destination;
      if (manual) currentStep = manual.index;
      else {
        // A small deadband prevents trackpad jitter around the step boundaries.
        while (currentStep < 3 && progress >= (currentStep + 1) / 4 + .004) currentStep++;
        while (currentStep > 0 && progress < currentStep / 4 - .004) currentStep--;
      }
      fill(progress); commit(currentStep);
      if (!settled && visible) frame = requestAnimationFrame(paint);
      else last = 0;
    };
    const schedule = () => { dirty = true; if (!frame && !document.hidden) frame = requestAnimationFrame(paint); };
    const interrupt = () => {
      if (!manual) return;
      clearManual();
      window.scrollTo({ top: window.scrollY, behavior: "instant" });
      progress = null; last = 0; schedule();
    };
    const onKey = event => {
      if (!["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(event.key)) return;
      if (event.target instanceof Element) {
        if (event.target.closest("input,textarea,select,[contenteditable]")) return;
        if (event.key === " " && event.target.closest("button")) return;
      }
      interrupt();
    };
    const resize = () => { interrupt(); progress = null; last = 0; schedule(); };
    const scroll = () => { if (visible && media.matches) schedule(); };
    const scrollEnd = () => {
      if (manual && Math.abs(window.scrollY - manual.top) < 3) { clearManual(); schedule(); }
    };
    const onVisibility = () => {
      if (document.hidden) { cancelAnimationFrame(frame); frame = 0; last = 0; }
      else schedule();
    };
    control.current = index => {
      if (!media.matches) return;
      const next = Math.max(0, Math.min(3, index));
      const { bounds, runway } = read();
      const goal = (next + .25) / 4;
      const top = window.scrollY + bounds.top - headerHeight + runway * goal;
      clearManual();
      manual = { index: next, top, progress: goal };
      progress = goal; currentStep = next; last = 0;
      fill(goal); commit(next);
      // A new click replaces this target; user scrolling immediately releases it.
      manualTimer = window.setTimeout(() => { clearManual(); schedule(); }, 1800);
      window.scrollTo({ top, behavior: "smooth" });
      schedule();
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
      else { cancelAnimationFrame(frame); frame = 0; last = 0; }
    });
    const sizing = new ResizeObserver(resize);
    observer.observe(section); sizing.observe(section); sizing.observe(stage);
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("scrollend", scrollEnd);
    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("wheel", interrupt, { passive: true });
    window.addEventListener("touchstart", interrupt, { passive: true });
    window.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onVisibility);
    media.addEventListener("change", resize);
    schedule();
    return () => {
      control.current = null; clearManual(); cancelAnimationFrame(frame);
      observer.disconnect(); sizing.disconnect();
      window.removeEventListener("scroll", scroll); window.removeEventListener("scrollend", scrollEnd);
      window.removeEventListener("resize", resize); window.removeEventListener("wheel", interrupt);
      window.removeEventListener("touchstart", interrupt); window.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onVisibility); media.removeEventListener("change", resize);
      section.style.removeProperty("--process-progress");
    };
  }, [sectionRef]);
  const select = useCallback(index => control.current?.(index), []);
  return { ...story, select };
}
