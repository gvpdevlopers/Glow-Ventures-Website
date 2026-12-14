import { m as motion, useReducedMotion } from "framer-motion";
import InfinityLogo from "./home/InfinityLogo";
import "../../styles/brand-intro-hero.css";

export default function BrandIntroHero({ id, className, eyebrow, title, highlight, description, detail, actions }) {
  const reduced = useReducedMotion();
  const entrance = delay => ({ initial: reduced ? false : { opacity:0, y:12 }, animate:{ opacity:1, y:0 }, transition:{ duration:reduced ? 0 : .65, delay:reduced ? 0 : delay, ease:[.22,1,.36,1] } });
  return <section className={`gvi-hero ${className}`} aria-labelledby={id}>
    <div className="gvi-watermark" aria-hidden="true"><InfinityLogo /></div>
    <div className="gvi-content">
      <motion.p className="gvi-eyebrow" {...entrance(0)}>{eyebrow}</motion.p>
      <h1 id={id}><motion.span {...entrance(.06)}>{title}</motion.span><motion.em {...entrance(.14)}>{highlight}</motion.em></h1>
      <motion.p className="gvi-description" {...entrance(.2)}>{description}</motion.p>
      <motion.p className="gvi-detail" aria-hidden={!detail || undefined} {...entrance(.24)}>{detail || "\u00a0"}</motion.p>
      <motion.div className="gvi-actions" {...entrance(.28)}>{actions}</motion.div>
    </div>
  </section>;
}
