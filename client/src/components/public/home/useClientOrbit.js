import { useEffect, useRef } from "react";

/** A single transform loop, no per-frame React state or layout measurements. */
export default function useClientOrbit(sectionRef, sceneRef, paused = false) {
  const pauseRef = useRef(paused);
  useEffect(() => {
    pauseRef.current = paused;
    sectionRef.current?.dispatchEvent(new Event("client-motion-change"));
  }, [paused, sectionRef]);
  useEffect(() => {
    const section = sectionRef.current, scene = sceneRef.current;
    const cards = [...scene.querySelectorAll(".client-position")];
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const mobileQuery = matchMedia("(max-width: 1023px)");
    let width = 0, height = 0, mobile = false, visible = false;
    let focused = false, touching = false, frame = 0, last = 0;
    let phase = 0, activeTime = 0;
    const trackLength = 2.5;
    const wrap = value => ((value + 1.25) % trackLength + trackLength) % trackLength - 1.25;
    const paint = () => {
      if (mobile) {
        cards.forEach(card => {
          card.style.transform = "none";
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
    const eligible = () => visible && !mobile && !document.hidden && !reduce.matches && !focused && !touching && !pauseRef.current;
    const tick = time => {
      frame = 0;
      if (!eligible()) {
        section.dataset.orbitState = "paused";
        if (reduce.matches) paint();
        return;
      }
      if (!last) last = time;
      // Advance every display frame; a 30fps threshold creates uneven 33/50ms steps.
      const step = Math.min(time - last, 50);
      last = time;
      activeTime += step;
      phase += step * trackLength / 160000;
      paint();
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
      scene.tabIndex = mobile ? -1 : 0;
      scene.setAttribute("aria-label", mobile || reduce.matches ? "Our 15 client brands" : "Client logo orbit. Use left and right arrow keys to browse. Movement pauses on keyboard focus.");
      paint(); sync();
    };
    const preference = () => { paint(); sync(); };
    const focusIn = () => { focused = true; sync(); };
    const focusOut = e => { focused = scene.contains(e.relatedTarget); sync(); };
    const down = () => { touching = true; sync(); };
    const up = () => { if (!touching) return; touching = false; sync(); };
    const key = e => {
      if ((mobile || reduce.matches) || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
      e.preventDefault();
      if (e.key === "Home") phase = 0;
      else if (e.key === "End") phase = -2;
      else phase += e.key === "ArrowRight" ? .5 : -.5;
      paint();
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      section.dataset.orbitVisible = String(visible);
      if (visible) { section.dataset.orbitRevealed = "true"; paint(); }
      sync();
    }, { threshold: .05 });
    const sizing = new ResizeObserver(resize);
    observer.observe(section); sizing.observe(scene);
    scene.addEventListener("focusin", focusIn); scene.addEventListener("focusout", focusOut);
    scene.addEventListener("pointerdown", down); window.addEventListener("pointerup", up);
    scene.addEventListener("pointercancel", up); scene.addEventListener("keydown", key);
    document.addEventListener("visibilitychange", sync);
    reduce.addEventListener("change", preference); mobileQuery.addEventListener("change", resize);
    section.addEventListener("client-motion-change", sync);
    resize();
    return () => {
      section.removeEventListener("client-motion-change", sync);
      cancelAnimationFrame(frame); observer.disconnect(); sizing.disconnect();
      scene.removeEventListener("focusin", focusIn); scene.removeEventListener("focusout", focusOut);
      scene.removeEventListener("pointerdown", down); window.removeEventListener("pointerup", up);
      scene.removeEventListener("pointercancel", up); scene.removeEventListener("keydown", key);
      document.removeEventListener("visibilitychange", sync);
      reduce.removeEventListener("change", preference); mobileQuery.removeEventListener("change", resize);
    };
  }, [sectionRef, sceneRef]);
}
