import { useEffect } from "react";

/** Pointer-only SVG patch. No React renders or animation frames while idle. */
export default function useLiquidLogo({ svgRef, baseRef, patchRef, patchMoveRef, sourceRef, filterRef, displacementRef, circleRef, inverseId }) {
  useEffect(() => {
    const svg = svgRef.current;
    const base = baseRef.current;
    const patch = patchRef.current;
    const patchMove = patchMoveRef.current;
    const source = sourceRef.current;
    const filter = filterRef.current;
    const displacement = displacementRef.current;
    const circle = circleRef.current;

    const hero = svg.closest(".main-hero, .gah-hero, .gvc-hero");
    const media = matchMedia("(min-width: 1024px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    let frame = 0, previous = 0, matrix = null, scale = 1;
    let x = 0, y = 0, targetX = 0, targetY = 0, energy = 0, impulse = 0;
    let lastMove = 0, lastX = null, lastY = null, entered = false, enabled = media.matches;
    // Sample the actual brand contours once, not on pointer moves or React renders.
    // The hidden contour paths are geometry only; their strokes stay invisible.
    let contourPoints = null;
    const nearestContour = (point) => {
      if (!contourPoints) {
        contourPoints = Array.from(base.querySelectorAll(".main-hero-mark__glow:not(.main-hero-mark__glow--soft)"))
          .flatMap(path => {
            const length = path.getTotalLength();
            const count = Math.max(1, Math.ceil(length / 16));
            return Array.from({ length: count + 1 }, (_, index) => path.getPointAtLength(length * index / count));
          });
      }
      let nearest = point, nearestDistance = Infinity;
      for (const sample of contourPoints) {
        const distance = (sample.x - point.x) ** 2 + (sample.y - point.y) ** 2;
        if (distance < nearestDistance) { nearestDistance = distance; nearest = sample; }
      }
      return nearest;
    };
    const hide = () => {
      cancelAnimationFrame(frame); frame = 0; previous = 0;
      energy = 0; impulse = 0; entered = false; lastX = lastY = null;
      base.removeAttribute("mask");
      patch.style.display = "none";
      displacement.setAttribute("scale", "0");
      svg.dataset.liquidActive = "false";
    };
    const tick = (time) => {
      frame = 0;
      if (!enabled || document.hidden) { hide(); return; }
      const dt = Math.min((time - (previous || time - 16.67)) / 16.67, 3);
      previous = time;
      if (!matrix) {
        const screen = svg.getScreenCTM();
        if (!screen) { hide(); return; }
        matrix = screen.inverse(); scale = Math.hypot(screen.a, screen.b);
        // Fixed local filter region lets the browser retain the procedural noise texture.
        const extent = 164 / Math.max(scale, .1);
        filter.setAttribute("x", -extent); filter.setAttribute("y", -extent);
        filter.setAttribute("width", extent * 2); filter.setAttribute("height", extent * 2);
      }
      const cursor = new DOMPoint(targetX, targetY).matrixTransform(matrix);
      const point = nearestContour(cursor);
      if (!entered) { x = point.x; y = point.y; entered = true; }
      const follow = 1 - Math.pow(.76, dt);
      x += (point.x - x) * follow; y += (point.y - y) * follow;
      impulse *= Math.pow(.90, dt);
      energy += (impulse - energy) * (1 - Math.pow(.80, dt));
      // Expand the disturbed patch as its energy dissipates: a restrained outward ripple.
      const age = Math.min((time - lastMove) / 900, 1);
      const radius = (90 + age * 50) / Math.max(scale, .1);
      circle.setAttribute("cx", x.toFixed(2));
      circle.setAttribute("cy", y.toFixed(2));
      circle.setAttribute("r", radius.toFixed(2));
      patchMove.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
      source.setAttribute("transform", `translate(${(-x).toFixed(2)} ${(-y).toFixed(2)})`);
      displacement.setAttribute("scale", (energy * 18 * (1 + Math.sin(time * .009 - age * 5) * .12) / Math.max(scale, .1)).toFixed(2));
      if (energy < .006 && impulse < .006) { hide(); return; }
      frame = requestAnimationFrame(tick);
    };
    const move = (event) => {
      if (!enabled || event.pointerType !== "mouse") return;
      const now = performance.now();
      const distance = lastX === null ? 0 : Math.hypot(event.clientX - lastX, event.clientY - lastY);
      const velocity = distance / Math.max(now - lastMove, 8);
      targetX = event.clientX; targetY = event.clientY;
      lastX = targetX; lastY = targetY; lastMove = now;
      impulse = Math.min(.7, Math.max(impulse, .3 + velocity * .25));
      if (!frame) {
        base.setAttribute("mask", `url(#${inverseId})`);
        patch.style.display = "";
        svg.dataset.liquidActive = "true";
        frame = requestAnimationFrame(tick);
      }
    };
    const leave = () => { impulse = 0; lastX = lastY = null; };
    const geometryChanged = () => { matrix = null; };
    const visibility = () => { if (document.hidden) hide(); };
    const change = () => { enabled = media.matches; hide(); matrix = null; };
    const observer = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) hide(); });
    observer.observe(hero);
    hero.addEventListener("pointermove", move, { passive: true });
    hero.addEventListener("pointerleave", leave);
    hero.addEventListener("pointercancel", leave);
    window.addEventListener("resize", geometryChanged, { passive: true });
    window.addEventListener("scroll", geometryChanged, { passive: true });
    document.addEventListener("visibilitychange", visibility);
    media.addEventListener("change", change);
    return () => {
      hide(); observer.disconnect();
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", leave);
      hero.removeEventListener("pointercancel", leave);
      window.removeEventListener("resize", geometryChanged);
      window.removeEventListener("scroll", geometryChanged);
      document.removeEventListener("visibilitychange", visibility);
      media.removeEventListener("change", change);
    };
  }, [svgRef, baseRef, patchRef, patchMoveRef, sourceRef, filterRef, displacementRef, circleRef, inverseId]);
}
