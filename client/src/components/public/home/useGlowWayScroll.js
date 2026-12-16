import { useLayoutEffect } from "react";
import { HOME_PARALLAX_ENABLED } from "./homeParallax";

const clamp = value => Math.max(0, Math.min(1, value));
const smoothstep = value => value * value * (3 - 2 * value);
const phase = (value, start, end) => smoothstep(clamp((value - start) / (end - start)));
const timeline = {
  like: [.02, .23, 14],
  stero: [.16, .55, 0],
  business: [.48, .79, 16],
  signature: [.68, .92, 8],
};
const properties = [
  "--gw-ring-depth", "--gw-wave-depth", "--gw-type-depth", "--gw-scroll-light-x",
  "--gw-business-tone", "--gw-ring-turn", "--gw-ring-light-angle", "--gw-ring-light-opacity",
  "--gw-pointer-x", "--gw-pointer-y", "--gw-hover-energy", "--gw-hover-light-x",
  "--gw-hover-lift", "--gw-hover-tilt-x", "--gw-hover-tilt-y",
];

/** One reversible scroll story and pointer response. Paint only while settling. */
export default function useGlowWayScroll(sectionRef) {
  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section || typeof IntersectionObserver === "undefined") return;
    const nodes = [...section.querySelectorAll("[data-gw-reveal]")];
    const rings = [...section.querySelectorAll(".glow-energy > span")];
    const word = section.querySelector(".glow-steroids-word");
    const headline = section.querySelector("h2");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const compact = matchMedia("(max-width: 1023px)");
    const fine = matchMedia("(min-width: 1024px) and (hover: hover) and (pointer: fine)");
    const forced = matchMedia("(forced-colors: active)");
    const current = { progress: 0, finish: 0, depth: 0, hover: 0, light: -25, x: 0, y: 0, tiltX: 0, tiltY: 0 };
    const target = { ...current };
    let visible = false, primed = false, frame = 0, dirty = true, last = 0, pointerEnabled = false;
    let sectionBox, wordBox;

    const clearPointer = () => {
      target.hover = target.x = target.y = target.tiltX = target.tiltY = 0;
      section.dataset.wordHover = "false";
    };
    const reset = () => {
      cancelAnimationFrame(frame); frame = 0; last = 0;
      clearPointer();
      Object.assign(current, { hover: 0, light: -25, x: 0, y: 0, tiltX: 0, tiltY: 0 });
      target.light = -25;
      nodes.forEach(node => ["opacity", "transform", "clip-path"].forEach(property => node.style.removeProperty(property)));
      rings.forEach(ring => { ring.style.removeProperty("transform"); ring.style.removeProperty("opacity"); });
      properties.forEach(property => section.style.removeProperty(property));
      section.dataset.scrollMotion = "off";
    };
    const read = () => {
      sectionBox = section.getBoundingClientRect();
      wordBox = word.getBoundingClientRect();
      const viewport = innerHeight;
      // Sequence the actual headline as it enters, not the section's empty top edge.
      const headlineTop = headline.getBoundingClientRect().top;
      target.progress = clamp((viewport * (compact.matches ? .85 : .86) - headlineTop) / (viewport * (compact.matches ? .6 : .65)));
      target.finish = clamp((viewport * .72 - sectionBox.top) / (viewport * .72 + sectionBox.height * .42));
      target.depth = compact.matches || !HOME_PARALLAX_ENABLED ? 0 : Math.max(-1, Math.min(1, (viewport * .5 - sectionBox.top - sectionBox.height * .5) / viewport)) * 12;
      dirty = false;
    };
    const paint = () => {
      const { progress, finish, depth, hover, light, x, y, tiltX, tiltY } = current;
      nodes.forEach(node => {
        const kind = node.dataset.gwReveal;
        const [start, end, distance] = timeline[kind];
        // Phones see the section for less scroll, so finish the reveal sooner there.
        const amount = phase(compact.matches ? Math.min(1, progress * 1.4) : progress, start, end);
        if (kind === "stero") {
          // Keep a single text run and native kerning; allow the italic overhang.
          node.style.clipPath = `inset(-12% ${(108 - amount * 116).toFixed(3)}% -14% -8%)`;
          node.style.opacity = amount > 0 ? "1" : "0";
        } else {
          node.style.opacity = amount.toFixed(4);
          node.style.transform = `translate3d(0,${((1 - amount) * Math.min(distance, compact.matches ? 6 : distance)).toFixed(3)}px,0)`;
        }
      });
      // A single reflection crosses during the reveal and finishes on white.
      section.style.setProperty("--gw-scroll-light-x", `${(-25 + phase(progress, .26, .85) * 150).toFixed(3)}%`);
      section.style.setProperty("--gw-business-tone", (165 + phase(progress, .48, .9) * 90).toFixed(2));
      rings.forEach((ring, index) => {
        const expansion = phase(finish, index * .05, .82 + index * .04);
        ring.style.transform = `scale(${(.45 + index * .19 + expansion * (.025 + index * .008)).toFixed(4)})`;
        ring.style.opacity = (.055 + index * .012 + Math.sin(expansion * Math.PI) * .035).toFixed(4);
      });
      section.style.setProperty("--gw-ring-light-angle", `${(-60 + phase(finish, .12, .92) * 180).toFixed(3)}deg`);
      section.style.setProperty("--gw-ring-light-opacity", (Math.sin(phase(finish, .15, .98) * Math.PI) * .32).toFixed(4));
      section.style.setProperty("--gw-ring-turn", `${(-.5 + finish).toFixed(3)}deg`);
      section.style.setProperty("--gw-ring-depth", `${depth.toFixed(3)}px`);
      section.style.setProperty("--gw-wave-depth", `${(-depth * .25).toFixed(3)}px`);
      section.style.setProperty("--gw-type-depth", `${(-depth * .12).toFixed(3)}px`);
      section.style.setProperty("--gw-pointer-x", `${x.toFixed(3)}px`);
      section.style.setProperty("--gw-pointer-y", `${y.toFixed(3)}px`);
      section.style.setProperty("--gw-hover-energy", (hover * .28).toFixed(4));
      section.style.setProperty("--gw-hover-light-x", `${light.toFixed(3)}%`);
      section.style.setProperty("--gw-hover-lift", `${(-hover * 2).toFixed(3)}px`);
      section.style.setProperty("--gw-hover-tilt-x", `${tiltX.toFixed(3)}deg`);
      section.style.setProperty("--gw-hover-tilt-y", `${tiltY.toFixed(3)}deg`);
    };
    const tick = time => {
      frame = 0;
      if (!visible || document.hidden || reduced.matches || forced.matches) return;
      if (dirty) read();
      const delta = last ? Math.min(time - last, 64) : 16;
      last = time;
      const blend = 1 - Math.exp(-delta / 85);
      let settled = true;
      for (const key of Object.keys(current)) {
        current[key] += (target[key] - current[key]) * blend;
        const tolerance = key === "depth" || key === "light" ? .02 : .0005;
        if (Math.abs(target[key] - current[key]) < tolerance) current[key] = target[key];
        else settled = false;
      }
      paint();
      if (!settled) frame = requestAnimationFrame(tick);
      else last = 0;
    };
    const schedule = () => {
      if (visible && !document.hidden && !reduced.matches && !forced.matches && !frame) frame = requestAnimationFrame(tick);
    };
    const invalidate = () => { dirty = true; schedule(); };
    const move = event => {
      if (event.pointerType !== "mouse" || !pointerEnabled || !sectionBox || !wordBox) return;
      if (HOME_PARALLAX_ENABLED) {
        target.x = (clamp((event.clientX - sectionBox.left) / sectionBox.width) - .5) * 6;
        target.y = (clamp((event.clientY - sectionBox.top) / sectionBox.height) - .5) * 4;
      }
      if (word.contains(event.target)) {
        const horizontal = clamp((event.clientX - wordBox.left) / wordBox.width);
        const vertical = clamp((event.clientY - wordBox.top) / wordBox.height);
        target.light = horizontal * 100;
        target.tiltX = (.5 - vertical) * 1.2;
        target.tiltY = (horizontal - .5) * 1.6;
      }
      schedule();
    };
    const enterWord = event => {
      if (!pointerEnabled || event.pointerType !== "mouse") return;
      target.hover = 1;
      section.dataset.wordHover = "true";
      move(event); schedule();
    };
    const leaveWord = () => {
      target.hover = target.tiltX = target.tiltY = 0;
      section.dataset.wordHover = "false";
      schedule();
    };
    const leaveSection = () => { clearPointer(); schedule(); };
    const enablePointer = enabled => {
      if (enabled === pointerEnabled) return;
      pointerEnabled = enabled;
      const action = enabled ? "addEventListener" : "removeEventListener";
      section[action]("pointermove", move, { passive: true });
      section[action]("pointerleave", leaveSection);
      word[action]("pointerenter", enterWord);
      word[action]("pointerleave", leaveWord);
      if (!enabled) clearPointer();
    };
    const sync = () => {
      const disabled = reduced.matches || forced.matches;
      enablePointer(fine.matches && !disabled && !document.hidden);
      if (disabled) { primed = false; reset(); return; }
      section.dataset.scrollMotion = compact.matches ? "compact" : "desktop";
      if (document.hidden) { cancelAnimationFrame(frame); frame = 0; last = 0; return; }
      // Measuring forces a full layout. The section starts below the fold, so wait until it nears the
      // viewport (see the observer) instead of measuring during hydration.
      if (!visible) return;
      prime(); schedule();
    };
    const prime = () => {
      primed = true;
      read();
      for (const key of ["progress", "finish", "depth"]) current[key] = target[key];
      paint();
    };
    // "Visible" starts half a viewport early, so the first measure and paint land before it shows.
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !primed && !reduced.matches && !forced.matches) prime();
      if (visible) invalidate();
      else {
        cancelAnimationFrame(frame); frame = 0; last = 0;
        clearPointer();
        if (primed && !reduced.matches && !forced.matches) {
          read(); Object.assign(current, target); paint();
        }
      }
    }, { rootMargin: "50% 0px" });
    const sizing = new ResizeObserver(invalidate);
    observer.observe(section); sizing.observe(section); sizing.observe(word);
    window.addEventListener("scroll", invalidate, { passive: true });
    window.addEventListener("resize", invalidate, { passive: true });
    [reduced, compact, fine, forced].forEach(query => query.addEventListener("change", sync));
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      observer.disconnect(); sizing.disconnect(); enablePointer(false); reset();
      window.removeEventListener("scroll", invalidate); window.removeEventListener("resize", invalidate);
      [reduced, compact, fine, forced].forEach(query => query.removeEventListener("change", sync));
      document.removeEventListener("visibilitychange", sync);
    };
  }, [sectionRef]);
}
