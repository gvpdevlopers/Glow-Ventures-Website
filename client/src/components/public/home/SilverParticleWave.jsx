import { useEffect, useRef } from "react";

/** One procedural silver surface. Render at a paced 30fps only while visible. */
export default function SilverParticleWave() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0, height = 0, frame = 0, last = 0, elapsed = 0, accumulated = 0, visible = false;
    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const mobile = width < 600, columns = mobile ? 28 : 52, rows = mobile ? 15 : 25;
      const phase = reduce.matches ? .7 : elapsed * .000085;
      for (let row = 0; row < rows; row++) {
        const depth = row / (rows - 1), perspective = .28 + depth * .95;
        for (let column = 0; column < columns; column++) {
          const u = column / (columns - 1) * 2 - 1;
          const wave = Math.sin(u * 4.5 + depth * 5.8 - phase) * (.035 + depth * .065)
            + Math.cos(u * 2.2 - depth * 4.2 + phase * .55) * .04;
          const x = width * (.56 + u * .61 * perspective + Math.sin(depth * 5 + phase * .4) * .035);
          const y = height * (.12 + depth * .8 + wave);
          const light = Math.max(0, Math.sin(u * 3.8 + depth * 6.4 - phase * .6));
          const edge = Math.min(1, (1 - Math.abs(u)) * 5);
          const alpha = (.035 + depth * .3) * (.35 + light * .65) * edge;
          const radius = (.45 + depth * 1.65) * (mobile ? .85 : 1.1);
          ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(189,189,189,${alpha.toFixed(3)})`; ctx.fill();
        }
      }
    };
    const tick = (time) => {
      frame = 0;
      if (!visible || document.hidden || reduce.matches) return;
      const delta = last ? Math.min(time - last, 64) : 0;
      last = time;
      elapsed += delta;
      accumulated += delta;
      // Carry the remainder forward instead of dropping time on each draw.
      if (accumulated >= 1000 / 30) {
        accumulated %= 1000 / 30;
        draw();
      }
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      cancelAnimationFrame(frame); frame = 0; last = 0; accumulated = 0;
      canvas.dataset.animating = String(visible && !document.hidden && !reduce.matches);
      if (visible && !document.hidden) {
        draw(); if (!reduce.matches) frame = requestAnimationFrame(tick);
      }
    };
    const resize = () => {
      const box = canvas.getBoundingClientRect(); width = box.width; height = box.height;
      const dpr = Math.min(devicePixelRatio || 1, width < 600 ? 1 : 1.5);
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); if (visible) draw();
    };
    const sizing = new ResizeObserver(resize); sizing.observe(canvas);
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; start(); }, { threshold: .01 });
    observer.observe(canvas);
    reduce.addEventListener("change", start); document.addEventListener("visibilitychange", start);
    resize();
    return () => { cancelAnimationFrame(frame); sizing.disconnect(); observer.disconnect(); reduce.removeEventListener("change", start); document.removeEventListener("visibilitychange", start); };
  }, []);
  return <canvas ref={ref} className="glow-statement-wave" aria-hidden="true" />;
}
