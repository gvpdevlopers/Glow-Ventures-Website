import { useSyncExternalStore } from "react";
import { m as motion, useScroll, useSpring, useTransform } from "framer-motion";

const query = "(prefers-reduced-motion: reduce)";
const subscribe = callback => {
  const media = matchMedia(query);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
};
const getSnapshot = () => matchMedia(query).matches;

function MovingEdge({ target }) {
  const { scrollYProgress } = useScroll({ target, offset: ["start end", "start start"] });
  // Match the existing bottom curve's spring, with a much smaller range.
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: .3, restDelta: .0005, restSpeed: .002 });
  const scaleY = useTransform(progress, [0, 1], [1, .55]);
  return <motion.div className="glow-top-surface" style={{ scaleY }} />;
}

export default function GlowWayTopTransition({ target }) {
  const reduce = useSyncExternalStore(subscribe, getSnapshot, () => true);
  return <div className="glow-top-curve" aria-hidden="true">
    {reduce ? <div className="glow-top-surface glow-top-surface--static" /> : <MovingEdge target={target} />}
  </div>;
}
