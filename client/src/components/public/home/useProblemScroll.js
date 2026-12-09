import { useLayoutEffect } from "react";

const clamp = value => Math.min(1, Math.max(0, value));
const ease = value => value * value * (3 - 2 * value);

/** Local scrubbed sequence: no pin, spacer, React updates, or permanent render loop. */
export default function useProblemScroll(ref, structureKey = "") {
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const visual = root.querySelector(".problem-visual");
    const copy = root.querySelector(".main-problem-copy");
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const compact = matchMedia("(max-width: 1023px)");
    const nodes = [...root.querySelectorAll("[data-problem-reveal], [data-problem-line]")];
    let frame = 0, visible = false, dirty = true, previous = 0;
    let targets = { copy: 0, visual: 0 }, current = null;
    const reset = () => {
      cancelAnimationFrame(frame); frame = 0; current = null;
      nodes.forEach(node => { node.style.removeProperty("opacity"); node.style.removeProperty("transform"); node.style.removeProperty("stroke-dashoffset"); });
      root.dataset.problemSettled = "false";
      root.dataset.problemActive = "false";
    };
    const draw = time => {
      frame = 0;
      if (media.matches || !visible || document.hidden) return;
      if (dirty) {
        const height = innerHeight;
        const progress = (element, range) => clamp((height * .92 - element.getBoundingClientRect().top) / (height * range));
        const visualBounds = visual.getBoundingClientRect();
        // Keep the network fully open for reading, then reset as it exits
        // through the top. Returning from below reverses this same sequence.
        const returnProgress = clamp(visualBounds.bottom / (height * .65));
        targets = {
          copy: progress(copy, compact.matches ? .65 : .7),
          visual: Math.min(progress(visual, compact.matches ? .56 : .5), returnProgress),
        };
        dirty = false;
      }
      const delta = Math.min(time - previous || 16, 64);
      previous = time;
      if (!current) current = { ...targets };
      let unsettled = false;
      for (const key of ["copy", "visual"]) {
        const blend = 1 - Math.exp(-delta / (key === "visual" ? 50 : 70));
        current[key] += (targets[key] - current[key]) * blend;
        if (Math.abs(targets[key] - current[key]) < .0005) current[key] = targets[key];
        else unsettled = true;
      }
      nodes.forEach(node => {
        const data = node.dataset;
        const group = data.problemReveal || "visual";
        const progress = clamp((current[group] - Number(data.start)) / (Number(data.end) - Number(data.start)));
        const amount = group === "visual" ? 1 - Math.pow(1 - progress, 3) : ease(progress);
        if (node.hasAttribute("data-problem-line")) {
          node.style.strokeDashoffset = String(1 - amount);
          return;
        }
        node.style.opacity = String(amount);
        // SVG orbit groups only need opacity; CSS owns their coordinates.
        if (node.tagName.toLowerCase() === "g") return;
        const movement = compact.matches ? .45 : 1;
        const x = Number(data.x || 0) * (1 - amount) * movement;
        const y = Number(data.y ?? 12) * (1 - amount) * movement;
        const scale = compact.matches ? 1 : Number(data.scale || 1) + (1 - Number(data.scale || 1)) * amount;
        const turn = compact.matches ? 0 : Number(data.turn || 0) * (1 - amount);
        node.style.transform = `translate3d(${x}px,${y}px,0) scale(${scale}) rotate(${turn}deg)`;
      });
      root.dataset.problemSettled = String(current.visual > .999);
      if (unsettled) frame = requestAnimationFrame(draw);
    };
    const schedule = () => {
      dirty = true;
      if (!frame && visible && !media.matches && !document.hidden) frame = requestAnimationFrame(draw);
    };
    const updateMedia = () => { reset(); schedule(); };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      root.dataset.problemActive = String(visible && !document.hidden && !media.matches);
      if (visible) schedule();
      else { cancelAnimationFrame(frame); frame = 0; }
    }, { rootMargin: "100px" });
    const onVisibility = () => {
      root.dataset.problemActive = String(visible && !document.hidden && !media.matches);
      if (document.hidden) { cancelAnimationFrame(frame); frame = 0; }
      else schedule();
    };
    observer.observe(root);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    document.addEventListener("visibilitychange", onVisibility);
    media.addEventListener("change", updateMedia);
    compact.addEventListener("change", updateMedia);
    return () => {
      reset(); observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      document.removeEventListener("visibilitychange", onVisibility);
      media.removeEventListener("change", updateMedia);
      compact.removeEventListener("change", updateMedia);
    };
  }, [ref, structureKey]);
}
