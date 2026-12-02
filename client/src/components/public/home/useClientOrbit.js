import { useEffect } from "react";

/** A single transform loop, no per-frame React state or layout measurements. */
export default function useClientOrbit(sectionRef, sceneRef) {
  useEffect(() => {
    const section = sectionRef.current, scene = sceneRef.current;
    const cards = [...scene.querySelectorAll(".client-position")];
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const mobileQuery = matchMedia("(max-width: 599px)");
    let width = 0, height = 0, mobile = false, visible = false;
    let focused = false, touching = false, frame = 0, last = 0;
    let phase = 0, activeTime = 0, direction = 1, resumeAt = 0;
    const trackLength = 2.5;
    const wrap = value => ((value + 1.25) % trackLength + trackLength) % trackLength - 1.25;
    const paint = () => {
      if (mobile) {
        const scroll = scene.scrollLeft;
        cards.forEach((card, index) => {
          const center = index * 166 + 76 + 22 - scroll;
          const relative = Math.max(-1.4, Math.min(1.4, (center - width / 2) / (width / 2)));
          card.style.transform = reduce.matches ? "none" : `translate3d(0,${(relative * relative * 10).toFixed(2)}px,0) rotateY(${(-relative * 13).toFixed(2)}deg)`;
          card.style.zIndex = "1"; card.style.opacity = "1";
        });
      } else {
        cards.forEach((card, index) => {
          const layer = Math.floor(index / 5), slot = index % 5;
          // Three projected arcs fill the platform, rather than outlining an empty oval.
          const u = wrap((slot - 2) * .5 + (reduce.matches ? 0 : phase) * (layer === 1 ? -.88 : 1));
          const edge = u * u;
          const y = layer === 0 ? -.305 + .074 * edge : layer === 1 ? -.005 + .022 * edge : .31 - .074 * edge;
          const depth = layer === 0 ? -65 : layer === 1 ? 45 : 0;
          const scale = (layer === 0 ? .94 : layer === 1 ? 1.035 : .98) * (1 - .055 * edge);
          const float = reduce.matches ? 0 : Math.sin(activeTime * .00025 + layer * .8) * 1.5;
          const fade = Math.max(0, Math.min(1, (1.25 - Math.abs(u)) / .17));
          card.style.transform = `translate(-50%,-50%) translate3d(${(u * width * .385).toFixed(2)}px,${(y * height + float).toFixed(2)}px,${depth}px) rotateY(${(-u * 22).toFixed(2)}deg) rotateZ(${(u * (layer === 2 ? -1.4 : 1.4)).toFixed(2)}deg) scale(${scale.toFixed(4)})`;
          card.style.opacity = String(reduce.matches ? 1 : fade);
          card.style.zIndex = String(layer === 1 ? 30 : layer === 2 ? 20 : 10);
        });
      }
      scene.dataset.ready = "true";
    };
    const eligible = () => visible && !document.hidden && !reduce.matches && !focused && !touching;
    const tick = time => {
      frame = 0;
      if (!eligible()) return;
      if (!last) last = time;
      const dt = time - last;
      if (dt >= 1000 / 30) {
        last = time;
        const step = Math.min(dt, 80);
        activeTime += step;
        if (mobile) {
          if (time >= resumeAt) {
            const max = scene.scrollWidth - width;
            const next = scene.scrollLeft + direction * step * .012;
            scene.scrollLeft = Math.max(0, Math.min(max, next));
            if (next >= max || next <= 0) direction *= -1;
          }
        } else phase += step * trackLength / 160000;
        paint();
      }
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(frame); frame = 0; last = 0;
      section.dataset.orbitState = eligible() ? "running" : "paused";
      if (eligible()) frame = requestAnimationFrame(tick);
    };
    const resize = () => {
      const bounds = scene.getBoundingClientRect();
      width = bounds.width; height = bounds.height; mobile = mobileQuery.matches;
      paint(); sync();
    };
    const focusIn = () => { focused = true; sync(); };
    const focusOut = e => { focused = scene.contains(e.relatedTarget); sync(); };
    const down = () => { touching = true; sync(); };
    const up = () => { if (!touching) return; touching = false; resumeAt = performance.now() + 6000; sync(); };
    const scroll = () => { if (mobile) paint(); };
    const key = e => {
      if ((!mobile && reduce.matches) || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
      e.preventDefault();
      if (mobile) {
        const target = e.key === "Home" ? 0 : e.key === "End" ? scene.scrollWidth : scene.scrollLeft + (e.key === "ArrowRight" ? 166 : -166);
        scene.scrollTo({ left: target, behavior: reduce.matches ? "instant" : "smooth" });
      } else {
        if (e.key === "Home") phase = 0;
        else if (e.key === "End") phase = -2;
        else phase += e.key === "ArrowRight" ? .5 : -.5;
        paint();
      }
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) { section.dataset.orbitRevealed = "true"; paint(); }
      sync();
    }, { threshold: .05 });
    const sizing = new ResizeObserver(resize);
    observer.observe(section); sizing.observe(scene);
    scene.addEventListener("focusin", focusIn); scene.addEventListener("focusout", focusOut);
    scene.addEventListener("pointerdown", down); window.addEventListener("pointerup", up);
    scene.addEventListener("pointercancel", up); scene.addEventListener("scroll", scroll, { passive: true }); scene.addEventListener("keydown", key);
    document.addEventListener("visibilitychange", sync);
    reduce.addEventListener("change", resize); mobileQuery.addEventListener("change", resize);
    resize();
    return () => {
      cancelAnimationFrame(frame); observer.disconnect(); sizing.disconnect();
      scene.removeEventListener("focusin", focusIn); scene.removeEventListener("focusout", focusOut);
      scene.removeEventListener("pointerdown", down); window.removeEventListener("pointerup", up);
      scene.removeEventListener("pointercancel", up); scene.removeEventListener("scroll", scroll); scene.removeEventListener("keydown", key);
      document.removeEventListener("visibilitychange", sync);
      reduce.removeEventListener("change", resize); mobileQuery.removeEventListener("change", resize);
    };
  }, [sectionRef, sceneRef]);
}
