import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import "../../styles/kinetic-grid.css";

type Point = { x: number; y: number };
type GridNode = Point & { gx: number; gy: number; pin: number; proximity: number };
type Ripple = Point & { born: number };

/** Section-sized kinetic grid. Paints only during interaction, never over the page. */
export default function KineticGrid({ children, className, globalColor = "monochrome" }: {
  children?: ReactNode;
  className?: string;
  globalColor?: "default" | "monochrome";
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const host = hostRef.current, canvas = canvasRef.current;
    if (!host || !canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const ctx = context;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = matchMedia("(min-width: 768px) and (hover: hover) and (pointer: fine)");
    const tint = globalColor === "monochrome" ? "255,255,255" : "115,174,235";
    let width = 0, height = 0, cols = 0, rows = 0, frame = 0, last = 0;
    let visible = false, strength = 0, targetStrength = 0;
    let nodes: GridNode[] = [], ripples: Ripple[] = [];
    const mouse: Point = { x: 0, y: 0 }, target: Point = { x: 0, y: 0 };
    const interactive = () => !reduced.matches && finePointer.matches;
    const tile = document.createElement("canvas");
    tile.width = tile.height = 28;
    const texture = tile.getContext("2d");
    if (texture) { texture.fillStyle = "rgba(255,255,255,.02)"; texture.beginPath(); texture.arc(14, 14, .65, 0, Math.PI * 2); texture.fill(); }
    const dots = ctx.createPattern(tile, "repeat");

    const draw = (now: number) => {
      ctx.clearRect(0, 0, width, height);
      if (dots) { ctx.fillStyle = dots; ctx.fillRect(0, 0, width, height); }
      ripples = ripples.filter(ripple => now - ripple.born < 1100);
      for (const node of nodes) {
        const dx = node.gx - mouse.x, dy = node.gy - mouse.y;
        const distance = Math.hypot(dx, dy);
        const near = Math.max(0, 1 - distance / 220);
        node.proximity = near * node.pin * strength;
        const warp = near * near * Math.min(1, distance / 60) * 9 * node.pin * strength;
        node.x = node.gx - dx / (distance || 1) * warp;
        node.y = node.gy - dy / (distance || 1) * warp;
        for (const ripple of ripples) {
          const age = (now - ripple.born) / 1000;
          const rx = node.gx - ripple.x, ry = node.gy - ripple.y, rd = Math.hypot(rx, ry);
          const delta = rd - age * 230;
          if (Math.abs(delta) < 55) {
            const amount = Math.sin(delta / 55 * Math.PI) * (1 - age / 1.1) * 4 * node.pin;
            node.x -= rx / (rd || 1) * amount; node.y -= ry / (rd || 1) * amount;
          }
        }
      }
      const segment = (a: GridNode, b: GridNode) => {
        const p = (a.proximity + b.proximity) / 2;
        const t = p * p * (3 - 2 * p);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = t > .01 ? `rgba(${tint},${.055 + t * .14})` : "rgba(255,255,255,.055)";
        ctx.lineWidth = .6 + t * .2; ctx.stroke();
      };
      for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
        const index = row * cols + col;
        if (col + 1 < cols) segment(nodes[index], nodes[index + 1]);
        if (row + 1 < rows) segment(nodes[index], nodes[index + cols]);
      }
      for (const node of nodes) {
        const p = node.proximity, t = p * p * (3 - 2 * p), radius = 1 + t * .55;
        if (t > .65) {
          const glow = ctx.createRadialGradient(node.x, node.y, 0, node.x, node.y, 6);
          glow.addColorStop(0, `rgba(${tint},${t * .045})`); glow.addColorStop(1, `rgba(${tint},0)`);
          ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(node.x, node.y, 6, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = `rgba(${t > .01 ? tint : "255,255,255"},${.095 + t * .2})`;
        ctx.beginPath(); ctx.arc(node.x, node.y, radius, 0, Math.PI * 2); ctx.fill();
      }
      for (const ripple of ripples) {
        const age = (now - ripple.born) / 1000;
        ctx.beginPath(); ctx.arc(ripple.x, ripple.y, Math.max(0, age * 230), 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${tint},${Math.max(0, 1 - age / 1.1) * .045})`; ctx.lineWidth = 1; ctx.stroke();
      }
    };
    const tick = (time: number) => {
      frame = 0;
      if (!visible || document.hidden || !interactive()) return;
      const dt = last ? Math.min(64, time - last) : 16.7;
      last = time;
      const ease = 1 - Math.exp(-dt / 160);
      mouse.x += (target.x - mouse.x) * ease; mouse.y += (target.y - mouse.y) * ease;
      strength += (targetStrength - strength) * ease;
      const settled = Math.hypot(target.x - mouse.x, target.y - mouse.y) < .05 && Math.abs(targetStrength - strength) < .002;
      if (settled) { strength = targetStrength; mouse.x = target.x; mouse.y = target.y; }
      draw(time);
      if (!settled || ripples.length) { host.dataset.kineticState = "active"; frame = requestAnimationFrame(tick); }
      else host.dataset.kineticState = "idle";
    };
    const schedule = () => {
      if (!frame && visible && !document.hidden && interactive()) { last = 0; frame = requestAnimationFrame(tick); }
    };
    const reset = () => {
      cancelAnimationFrame(frame); frame = 0; last = 0; strength = targetStrength = 0; ripples = [];
      draw(performance.now()); host.dataset.kineticState = interactive() ? "idle" : "static";
    };
    const resize = () => {
      const bounds = host.getBoundingClientRect();
      width = bounds.width; height = bounds.height;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * dpr)); canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.max(2, Math.ceil(width / 55)) + 1; rows = Math.max(2, Math.ceil(height / 55)) + 1;
      nodes = [];
      for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
        const cp = Math.min(col / 1.5, (cols - 1 - col) / 1.5, 1);
        const rp = Math.min(row / 1.5, (rows - 1 - row) / 1.5, 1);
        const gx = col * width / (cols - 1), gy = row * height / (rows - 1);
        nodes.push({ gx, gy, x: gx, y: gy, pin: cp * cp * rp * rp, proximity: 0 });
      }
      reset();
    };
    const move = (event: PointerEvent) => {
      if (!interactive() || event.pointerType === "touch") return;
      const bounds = host.getBoundingClientRect();
      target.x = event.clientX - bounds.left; target.y = event.clientY - bounds.top;
      if (!targetStrength && !strength) { mouse.x = target.x; mouse.y = target.y; }
      targetStrength = 1; schedule();
    };
    const leave = () => { targetStrength = 0; schedule(); };
    const click = (event: MouseEvent) => {
      if (!interactive() || event.detail === 0) return;
      const bounds = host.getBoundingClientRect();
      ripples.push({ x: event.clientX - bounds.left, y: event.clientY - bounds.top, born: performance.now() });
      ripples = ripples.slice(-5); schedule();
    };
    const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (!visible) reset(); }, { threshold: 0 });
    const sizing = new ResizeObserver(resize);
    visibility.observe(host); sizing.observe(host);
    host.addEventListener("pointermove", move, { passive: true }); host.addEventListener("pointerleave", leave);
    host.addEventListener("click", click); window.addEventListener("resize", resize, { passive: true });
    reduced.addEventListener("change", reset); finePointer.addEventListener("change", reset);
    document.addEventListener("visibilitychange", reset);
    resize();
    return () => {
      cancelAnimationFrame(frame); visibility.disconnect(); sizing.disconnect();
      host.removeEventListener("pointermove", move); host.removeEventListener("pointerleave", leave); host.removeEventListener("click", click);
      window.removeEventListener("resize", resize); reduced.removeEventListener("change", reset); finePointer.removeEventListener("change", reset);
      document.removeEventListener("visibilitychange", reset);
    };
  }, [globalColor]);
  return <div ref={hostRef} className={cn("kinetic-grid", className)}>
    <canvas ref={canvasRef} className="kinetic-grid__canvas" aria-hidden="true"/>
    <div className="kinetic-grid__content">{children}</div>
  </div>;
}
