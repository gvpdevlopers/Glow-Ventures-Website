import { useLayoutEffect } from "react";
import { HOME_PARALLAX_ENABLED } from "./homeParallax";

const clamp = value => Math.max(0, Math.min(1, value));
const smoothstep = value => value * value * (3 - 2 * value);
const phase = (value, start, end) => smoothstep(clamp((value - start) / (end - start)));
const motionProperties = [
  "--gw-ring-depth", "--gw-wave-depth", "--gw-type-depth", "--gw-syringe-depth",
  "--gw-like-edge", "--gw-stero-edge", "--gw-ds-edge", "--gw-white-opacity",
  "--gw-business-tone", "--gw-ring-scale", "--gw-ring-turn", "--gw-ring-light-angle",
  "--gw-reflection-y", "--gw-reflection-opacity",
];
const timeline = {
  eyebrow: [0, .2, 12],
  like: [.08, .34, 20],
  stero: [.25, .56, 30],
  syringe: [.38, .65, 8],
  ds: [.34, .65, 30],
  "business-0": [.5, .73, 18],
  "business-1": [.55, .78, 18],
  "business-2": [.6, .83, 18],
};

/** Reversible section-only scrub. Read once per scroll/resize; paint only until settled. */
export default function useGlowWayScroll(sectionRef) {
  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const nodes = [...section.querySelectorAll("[data-gw-reveal]")];
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const compact = matchMedia("(max-width: 1023px)");
    let visible = false, frame = 0, dirty = true, last = 0;
    let progress = 0, target = 0, finish = 0, targetFinish = 0, depth = 0, targetDepth = 0;

    const reset = () => {
      cancelAnimationFrame(frame); frame = 0; last = 0;
      nodes.forEach(node => { node.style.removeProperty("opacity"); node.style.removeProperty("transform"); });
      motionProperties.forEach(property => section.style.removeProperty(property));
      section.dataset.scrollMotion = "off";
      section.dataset.ambient = "paused";
    };
    const read = () => {
      const bounds = section.getBoundingClientRect();
      const viewport = innerHeight;
      const start = compact.matches ? .8 : .9;
      const travel = compact.matches ? .55 : .8;
      target = clamp((viewport * start - bounds.top) / (viewport * travel));
      // Let the finish travel through the visible section, after the entrance.
      // No pinning or extra scroll runway: both tracks use the same section bounds.
      targetFinish = clamp((viewport * .72 - bounds.top) / (viewport * .72 + bounds.height * .42));
      targetDepth = compact.matches || !HOME_PARALLAX_ENABLED ? 0 : Math.max(-1, Math.min(1, (viewport * .5 - bounds.top - bounds.height * .5) / viewport)) * 18;
      dirty = false;
    };
    const paint = () => {
      nodes.forEach(node => {
        const kind = node.dataset.gwReveal;
        let [start, end, distance] = timeline[kind];
        if (compact.matches) {
          if (["stero", "ds", "syringe"].includes(kind)) { start = .22; end = .6; }
          if (kind.startsWith("business-")) { start = .48; end = .8; }
          distance = Math.min(distance, 8);
        }
        const amount = smoothstep(clamp((progress - start) / (end - start)));
        const scale = kind === "syringe" && !compact.matches ? .94 + amount * .06 : 1;
        node.style.opacity = String(amount);
        node.style.transform = `translate3d(0,${((1 - amount) * distance).toFixed(3)}px,0) scaleY(${scale.toFixed(4)})`;
      });
      // A single left-to-right front reveals the existing silver finish beneath white.
      // The I remains metallic; DS picks up the front after STERO and the syringe.
      const front = -.12 + phase(finish, .16, .93) * 1.24;
      const edge = (offset, width) => `${Math.max(-16, Math.min(116, (front - offset) / width * 100)).toFixed(3)}%`;
      section.style.setProperty("--gw-like-edge", `${(-16 + phase(finish, .08, .53) * 132).toFixed(3)}%`);
      section.style.setProperty("--gw-stero-edge", edge(0, .68));
      section.style.setProperty("--gw-ds-edge", edge(.75, .25));
      section.style.setProperty("--gw-white-opacity", (1 - phase(finish, .15, .82)).toFixed(4));
      const business = phase(finish, compact.matches ? .24 : .32, compact.matches ? .68 : .84);
      section.style.setProperty("--gw-business-tone", (165 + business * 90).toFixed(2));
      const reflection = phase(finish, .32, .9);
      section.style.setProperty("--gw-reflection-y", `${(-30 + reflection * 310).toFixed(3)}px`);
      section.style.setProperty("--gw-reflection-opacity", (Math.sin(reflection * Math.PI) * .28).toFixed(4));
      section.style.setProperty("--gw-ring-scale", (.99 + finish * .02).toFixed(4));
      section.style.setProperty("--gw-ring-turn", `${(-1 + finish * 2).toFixed(3)}deg`);
      section.style.setProperty("--gw-ring-light-angle", `${(-50 + finish * 105).toFixed(3)}deg`);
      section.style.setProperty("--gw-ring-depth", `${depth.toFixed(3)}px`);
      section.style.setProperty("--gw-wave-depth", `${(-depth * .35).toFixed(3)}px`);
      section.style.setProperty("--gw-type-depth", `${(-depth * .18).toFixed(3)}px`);
      section.style.setProperty("--gw-syringe-depth", `${(-depth * .08).toFixed(3)}px`);
    };
    const tick = time => {
      frame = 0;
      if (!visible || document.hidden || reduced.matches) return;
      if (dirty) read();
      const delta = last ? Math.min(time - last, 64) : 16;
      last = time;
      const blend = 1 - Math.exp(-delta / 85);
      progress += (target - progress) * blend;
      finish += (targetFinish - finish) * blend;
      depth += (targetDepth - depth) * blend;
      const settled = Math.abs(target - progress) < .0002 && Math.abs(targetFinish - finish) < .0002 && Math.abs(targetDepth - depth) < .02;
      if (settled) { progress = target; finish = targetFinish; depth = targetDepth; }
      paint();
      if (!settled) frame = requestAnimationFrame(tick);
      else last = 0;
    };
    const schedule = () => {
      dirty = true;
      if (visible && !document.hidden && !reduced.matches && !frame) frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      if (reduced.matches) { reset(); return; }
      section.dataset.scrollMotion = compact.matches ? "compact" : "desktop";
      section.dataset.ambient = visible && !document.hidden ? "running" : "paused";
      if (document.hidden) { cancelAnimationFrame(frame); frame = 0; last = 0; return; }
      read(); progress = target; finish = targetFinish; depth = targetDepth; paint(); schedule();
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      section.dataset.ambient = visible && !reduced.matches && !document.hidden ? "running" : "paused";
      if (visible) schedule();
      else {
        cancelAnimationFrame(frame); frame = 0; last = 0;
        if (!reduced.matches) { read(); progress = target; finish = targetFinish; depth = targetDepth; paint(); }
      }
    });
    const sizing = new ResizeObserver(schedule);
    observer.observe(section); sizing.observe(section);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    reduced.addEventListener("change", sync); compact.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      observer.disconnect(); sizing.disconnect(); reset();
      window.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule);
      reduced.removeEventListener("change", sync); compact.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [sectionRef]);
}
