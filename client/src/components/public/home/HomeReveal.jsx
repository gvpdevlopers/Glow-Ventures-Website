import { m as motion } from "framer-motion";
import useHomeMotion from "./useHomeMotion";
import { HOME_MOTION } from "./homeMotion";

/** Homepage-only entrance profile. Never wraps a scene in a second scroll effect. */
export default function HomeReveal({ children, as = "div", className = "", delay = 0, duration = HOME_MOTION.reveal, y = HOME_MOTION.distance, amount = .15, once = true, disabled = false, ...rest }) {
  const { compact, reduced } = useHomeMotion();
  const Element = motion[as] || motion.div;
  const staticContent = disabled || reduced;
  const visible = { opacity: 1, y: 0 };
  return <Element {...rest} className={`home-reveal${className ? ` ${className}` : ""}`} data-home-reveal={disabled ? "static" : "content"}
    initial={staticContent ? false : { opacity: 0, y: compact ? Math.min(y, HOME_MOTION.compactDistance) : y }}
    animate={staticContent ? visible : undefined}
    whileInView={staticContent ? undefined : visible}
    viewport={{ once, amount, margin: compact ? "0px 0px -12px 0px" : "0px 0px -24px 0px" }}
    transition={{ duration: staticContent ? 0 : compact ? Math.min(duration, HOME_MOTION.compactReveal) : duration, delay: staticContent ? 0 : Math.min(delay, compact ? .1 : .24), ease: HOME_MOTION.ease }}>
    {children}
  </Element>;
}
