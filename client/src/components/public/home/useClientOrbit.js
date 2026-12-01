import { useEffect } from "react";

/** A single transform loop, no per-frame React state or layout measurements. */
export default function useClientOrbit(sectionRef, sceneRef) {
  useEffect(() => {
    const section = sectionRef.current, scene = sceneRef.current;
    const cards = [...scene.querySelectorAll(".client-position")];
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const mobileQuery = matchMedia("(max-width: 599px)");
    let width = 0, height = 0, mobile = false, visible = false;
    let hovered = false, focused = false, touching = false, frame = 0, last = 0;
    let phase = -Math.PI / 2, activeTime = 0, direction = 1, resumeAt = 0;
    const circle = Math.PI * 2;
    const paint = () => {
      if (mobile) {
        const scroll = scene.scrollLeft;
        cards.forEach((card, index) => {
          const center = index * 166 + 76 + 22 - scroll;
          const relative = Math.max(-1.4, Math.min(1.4, (center - width / 2) / (width / 2)));
          card.style.transform = reduce.matches ? "none" : `translate3d(0,${(relative * relative * 10).toFixed(2)}px,0) rotateY(${(-relative * 13).toFixed(2)}deg)`;
          card.style.zIndex = "1";
        });
      } else {
        cards.forEach((card, index) => {
          const angle = phase + index * circle / cards.length;
          const x = Math.cos(angle), y = Math.sin(angle), depth = (y + 1) / 2;
          const float = reduce.matches ? 0 : Math.sin(activeTime * .00035 + index) * 2;
          card.style.transform = `translate(-50%,-50%) translate3d(${(x * width * .42).toFixed(2)}px,${(y * height * .37 + float).toFixed(2)}px,0) rotateY(${(-x * 34).toFixed(2)}deg) rotateZ(${(x * y * 4).toFixed(2)}deg) scale(${(.78 + depth * .22).toFixed(4)})`;
          card.style.zIndex = String(Math.round(depth * 100) + 1);
        });
      }
      scene.dataset.ready = "true";
    };
    const eligible = () => visible && !document.hidden && !reduce.matches && !hovered && !focused && !touching;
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
        } else phase += step * circle / 210000;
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
    const enter = e => { if (e.pointerType === "mouse") { hovered = true; sync(); } };
    const leave = e => { if (e.pointerType === "mouse") { hovered = false; sync(); } };
    const focusIn = () => { focused = true; sync(); };
    const focusOut = e => { focused = scene.contains(e.relatedTarget); sync(); };
    const down = () => { touching = true; sync(); };
    const up = () => { if (!touching) return; touching = false; resumeAt = performance.now() + 6000; sync(); };
    const scroll = () => { if (mobile) paint(); };
    const key = e => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
      e.preventDefault();
      if (mobile) {
        const target = e.key === "Home" ? 0 : e.key === "End" ? scene.scrollWidth : scene.scrollLeft + (e.key === "ArrowRight" ? 166 : -166);
        scene.scrollTo({ left: target, behavior: reduce.matches ? "instant" : "smooth" });
      } else {
        if (e.key === "Home") phase = -Math.PI / 2;
        else if (e.key === "End") phase = -Math.PI / 2 - (cards.length - 1) * circle / cards.length;
        else phase += e.key === "ArrowRight" ? circle / cards.length : -circle / cards.length;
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
    section.addEventListener("pointerenter", enter); section.addEventListener("pointerleave", leave);
    scene.addEventListener("focusin", focusIn); scene.addEventListener("focusout", focusOut);
    scene.addEventListener("pointerdown", down); window.addEventListener("pointerup", up);
    scene.addEventListener("pointercancel", up); scene.addEventListener("scroll", scroll, { passive: true }); scene.addEventListener("keydown", key);
    document.addEventListener("visibilitychange", sync);
    reduce.addEventListener("change", resize); mobileQuery.addEventListener("change", resize);
    resize();
    return () => {
      cancelAnimationFrame(frame); observer.disconnect(); sizing.disconnect();
      section.removeEventListener("pointerenter", enter); section.removeEventListener("pointerleave", leave);
      scene.removeEventListener("focusin", focusIn); scene.removeEventListener("focusout", focusOut);
      scene.removeEventListener("pointerdown", down); window.removeEventListener("pointerup", up);
      scene.removeEventListener("pointercancel", up); scene.removeEventListener("scroll", scroll); scene.removeEventListener("keydown", key);
      document.removeEventListener("visibilitychange", sync);
      reduce.removeEventListener("change", resize); mobileQuery.removeEventListener("change", resize);
    };
  }, [sectionRef, sceneRef]);
}
