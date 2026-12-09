import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { m as motion, useScroll, useSpring, useTransform } from "framer-motion";
import "../../../styles/glow-clients-transition.css";

const reducedQuery = "(prefers-reduced-motion: reduce)";
const compactQuery = "(max-width: 767px)";
const watch = (query, callback) => {
  const media = matchMedia(query);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
};
const watchReduced = callback => watch(reducedQuery, callback);
const watchCompact = callback => watch(compactQuery, callback);
const readReduced = () => matchMedia(reducedQuery).matches;
const readCompact = () => matchMedia(compactQuery).matches;

function GrowingSurface({ target, compact }) {
  const { scrollYProgress } = useScroll({ target, offset: ["start end", "start 20%"] });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: .3, restDelta: .0005, restSpeed: .002 });
  const scaleX = useTransform(progress, [0, 1], compact ? [1, 1.02] : [.84, 1.08]);
  const scaleY = useTransform(progress, [0, 1], compact ? [.55, 1] : [.12, 1]);
  return <motion.div className="glow-clients-surface" style={{ scaleX, scaleY }} />;
}

/** An attached leading edge for the existing Clients surface; no extra scroll space. */
export default function GlowClientsTransition({ children }) {
  const ref = useRef(null);
  const reduce = useSyncExternalStore(watchReduced, readReduced, () => true);
  const compact = useSyncExternalStore(watchCompact, readCompact, () => false);
  useLayoutEffect(() => {
    const root = ref.current;
    const dark = root.previousElementSibling;
    const content = dark?.querySelector(".glow-statement-content");
    if (!content) return;
    const measure = () => {
      // Stay below all typography, even on short displays or with larger text.
      const safeSpace = Math.max(0, dark.getBoundingClientRect().bottom - content.getBoundingClientRect().bottom - 24);
      const small = readCompact();
      const height = Math.min(small ? 44 : 120, innerWidth * .075, safeSpace);
      root.style.setProperty("--clients-arch-height", `${height.toFixed(2)}px`);
    };
    const sizing = new ResizeObserver(measure);
    sizing.observe(dark); sizing.observe(content); sizing.observe(root);
    window.addEventListener("resize", measure, { passive: true });
    measure();
    return () => { sizing.disconnect(); window.removeEventListener("resize", measure); };
  }, [compact]);
  return <div ref={ref} className="glow-clients-bridge" data-reduced-motion={Boolean(reduce)}>
    <div className="glow-clients-curve" aria-hidden="true">
      {reduce ? <div className="glow-clients-surface glow-clients-surface--static" /> : <GrowingSurface target={ref} compact={compact} />}
    </div>
    {children}
  </div>;
}
