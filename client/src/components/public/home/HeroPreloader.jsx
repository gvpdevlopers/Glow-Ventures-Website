import { useEffect, useLayoutEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { infinityPaths, infinityViewBox } from "../../../assets/glow-infinity-paths";
import "../../../styles/hero-preloader.css";

// index.html decides before the first paint whether this load gets the intro (the first full load
// of the home page in a visit, motion allowed) and marks <html> with intro-pending / intro-cover.
const root = () => document.documentElement;
const releaseHero = () => root().classList.remove("intro-pending", "intro-cover");
// Decided once per page load and kept, so a re-render (or React's StrictMode re-running effects in
// development) can never switch the intro off halfway. If the dark cover's safety timer already
// lifted it, the visitor is looking at the hero, so the intro is skipped rather than covering it.
let introState = null;
const wantsIntro = () => {
  introState ??= root().classList.contains("intro-pending") && root().classList.contains("intro-cover") && window.scrollY < 40;
  return introState;
};
const noSubscribe = () => () => {};
// Cleanup defers the release by a tick: StrictMode's immediate re-run cancels it, a real unmount does not.
let releaseTimer = 0;

/** The Glow logo fills with water, then settles into the hero's logo, while the page loads behind it. */
export default function HeroPreloader() {
  // Hidden on the server and while hydrating, so the prerendered HTML matches; then the client reads the gate.
  const wanted = useSyncExternalStore(noSubscribe, wantsIntro, () => false);
  const [dismissed, setDismissed] = useState(false);
  const visible = wanted && !dismissed;

  useEffect(() => { if (!wantsIntro()) releaseHero(); }, []);
  const rootRef = useRef(null);
  const id = useId().replaceAll(":", "");

  useLayoutEffect(() => {
    if (!visible) return undefined;
    clearTimeout(releaseTimer);
    const overlay = rootRef.current;
    // The overlay now paints the dark backdrop the page started with.
    root().classList.remove("intro-cover");
    const mark = overlay.querySelector(".hero-loader__mark");
    const wave = overlay.querySelector("[data-wave]");
    const crest = overlay.querySelector("[data-crest]");
    const ripple = overlay.querySelector("[data-ripple]");
    const number = overlay.querySelector("[data-progress]");
    const app = document.getElementById("root");
    const previousInert = app?.inert;
    const previousOverflow = document.body.style.overflow;
    const previousRootOverflow = document.documentElement.style.overflow;
    const previousPadding = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    const previousFocus = document.activeElement;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const animations = [];
    let targetMark;
    let previousMarkVisibility;
    let frame = 0;
    let timer;
    let finished = false;
    let start;
    let disposed = false;
    let fontsReady = !document.fonts || document.fonts.status === "loaded";
    // Fonts and the entire mounted page load concurrently with the introduction.
    document.fonts?.ready.then(() => { if (!disposed) fontsReady = true; });
    app?.setAttribute("inert", "");
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    if (scrollbarWidth) document.body.style.paddingRight = `${parseFloat(getComputedStyle(document.body).paddingRight) + scrollbarWidth}px`;
    overlay.focus({ preventScroll: true });

    const finish = () => {
      if (finished) return;
      finished = true;
      introState = false;
      mark.style.visibility = "hidden";
      if (targetMark) targetMark.style.visibility = previousMarkVisibility;
      releaseHero();
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      animations.forEach(animation => animation.cancel());
      if (app) app.inert = previousInert;
      document.documentElement.style.overflow = previousRootOverflow;
      document.body.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPadding;
      if (previousFocus instanceof HTMLElement && previousFocus !== document.body && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
      else document.querySelector(".main-hero-actions a")?.focus({ preventScroll: true });
      setDismissed(true);
    };
    const dissolve = () => {
      targetMark = document.querySelector(".main-hero-mark");
      const target = targetMark?.getBoundingClientRect();
      const from = mark.getBoundingClientRect();
      overlay.dataset.phase = "resolve";
      if (target && target.width && target.height) {
        const fill = getComputedStyle(targetMark.querySelector(".main-hero-mark__fill"));
        // FLIP the rendered SVG silhouette with a uniform transform: no per-frame layout.
        const scale = Math.min(from.width / 1901, from.height / 1061) / Math.min(target.width / 1901, target.height / 1061);
        const dx = from.left + from.width / 2 - target.left - target.width / 2;
        const dy = from.top + from.height / 2 - target.top - target.height / 2;
        Object.assign(mark.style, { left: `${target.left}px`, top: `${target.top}px`, width: `${target.width}px`, height: `${target.height}px`, transform: "none", transformOrigin: "center" });
        previousMarkVisibility = targetMark.style.visibility;
        // One visible silhouette during the handoff avoids a doubled watermark.
        targetMark.style.visibility = "hidden";
        animations.push(mark.animate([
          { transform: `translate(${dx}px,${dy}px) scale(${scale})`, opacity: 1, color: "#fff" },
          { transform: "translate(0,0) scale(1)", opacity: Number(fill.opacity), color: fill.fill },
        ], { duration: 850, easing: "cubic-bezier(.22,1,.36,1)", fill: "forwards" }));
      }
      animations.push(overlay.animate([{ backgroundColor: "#111" }, { backgroundColor: "#f4f4f3" }], { duration: 850, easing: "ease-in-out", fill: "forwards" }));
      timer = setTimeout(() => {
        releaseHero();
        // Fade only the backdrop. The loader owns the sole visible mark until finish.
        animations.push(overlay.animate([{ backgroundColor: "#f4f4f3" }, { backgroundColor: "rgb(244 244 243 / 0)" }], { duration: 350, easing: "ease-out", fill: "forwards" }));
        timer = setTimeout(finish, 350);
      }, 850);
    };
    const tick = now => {
      start ??= now;
      const elapsed = now - start;
      const ready = fontsReady || elapsed >= 4800;
      const progress = Math.min(elapsed / 3300, ready ? 1 : .99);
      const level = 1150 - progress * 1150;
      const amplitude = Math.sin(progress * Math.PI) * 38;
      let line = "";
      let rippleLine = "";
      for (let x = -100; x <= 2100; x += 22) {
        const y = level + Math.sin(x / 205 + now / 390) * amplitude + Math.sin(x / 370 - now / 620) * amplitude * .38;
        line += `${x === -100 ? "M" : "L"}${x},${y.toFixed(2)} `;
        const rippleY = level - 9 + Math.sin(x / 235 - now / 520) * amplitude * .8;
        rippleLine += `${x === -100 ? "M" : "L"}${x},${rippleY.toFixed(2)} `;
      }
      ripple.setAttribute("d", `${rippleLine} L2100,1250 L-100,1250 Z`);
      wave.setAttribute("d", `${line} L2100,1250 L-100,1250 Z`);
      crest.setAttribute("d", line);
      number.textContent = `${Math.round(progress * 100).toString().padStart(2, "0")}%`;
      if (progress < 1) frame = requestAnimationFrame(tick);
      else timer = setTimeout(dissolve, 180);
    };
    frame = requestAnimationFrame(tick);
    // Safety release also covers a stalled animation in a background tab.
    const safety = setTimeout(finish, 6500);
    media.addEventListener("change", finish);
    const escape = event => { if (event.key === "Escape") finish(); };
    document.addEventListener("keydown", escape);
    // A tap or click anywhere skips the intro too (phones have no Escape key): a short fade, then the hero.
    let skipping = false;
    const skip = () => {
      if (finished || skipping) return;
      skipping = true;
      releaseHero();
      const fade = overlay.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: "ease-out", fill: "forwards" });
      animations.push(fade);
      // Keep it hidden once the fade ends, so finish() cancelling the fade can't flash it back for a frame.
      const done = () => { overlay.style.opacity = "0"; finish(); };
      fade.finished.then(done, done);
    };
    overlay.addEventListener("pointerdown", skip);
    return () => {
      disposed = true;
      releaseTimer = setTimeout(releaseHero, 0);
      if (targetMark) targetMark.style.visibility = previousMarkVisibility;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      clearTimeout(safety);
      animations.forEach(animation => animation.cancel());
      media.removeEventListener("change", finish);
      document.removeEventListener("keydown", escape);
      overlay.removeEventListener("pointerdown", skip);
      if (app) app.inert = previousInert;
      document.documentElement.style.overflow = previousRootOverflow;
      document.body.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPadding;
    };
  }, [visible]);

  if (!visible) return null;
  return createPortal(<div ref={rootRef} className="hero-loader" role="dialog" aria-modal="true" aria-label="Welcome to Glow Ventures" tabIndex={-1}>
    <p className="hero-loader__sr" role="status">Loading Glow Ventures. Press Escape, or tap anywhere, to continue.</p>
    <svg className="hero-loader__mark" viewBox={infinityViewBox} aria-hidden="true">
      <defs>
        <clipPath id={`loader-clip-${id}`}><path d={infinityPaths.join(" ")} fillRule="evenodd" clipRule="evenodd" /></clipPath>
        <linearGradient id={`loader-fill-${id}`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#fff" /><stop offset=".5" stopColor="#f2f2f2" /><stop offset="1" stopColor="#fff" /></linearGradient>
      </defs>
      <path d={infinityPaths.join(" ")} fill="#414141" fillRule="evenodd" />
      <g clipPath={`url(#loader-clip-${id})`}>
        <path data-ripple fill="#fff" opacity=".23" />
        <path data-wave fill={`url(#loader-fill-${id})`} d="M-100,1250 H2100 V1300 H-100 Z" />
        <path data-crest fill="none" stroke="#fff" strokeWidth="3" opacity=".9" />
      </g>
      <path className="hero-loader__resolved" d={infinityPaths.join(" ")} fill="currentColor" fillRule="evenodd" />
    </svg>
    <div className="hero-loader__caption" aria-hidden="true"><span>Glow Ventures</span><span data-progress>00%</span></div>
  </div>, document.body);
}
