import { Link } from "react-router-dom";
import { m as motion, useReducedMotion } from "framer-motion";
import { ArrowDown } from "lucide-react";
import { ButtonWithIcon } from "../../ui/button-witn-icon";
import { infinityPaths, infinityViewBox } from "../../../assets/glow-infinity-paths";
import "../../../styles/about-intro-hero.css";

export default function AboutHero() {
  const reduced = useReducedMotion();
  const entrance = delay => ({
    initial: reduced ? false : { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: reduced ? 0 : .65, delay: reduced ? 0 : delay, ease: [.22, 1, .36, 1] },
  });
  return <section className="gah-hero" aria-labelledby="gab-title">
    <div className="gah-inner">
      <motion.div className="gah-meta" {...entrance(0)}><p>About Glow Ventures</p><span>Independent thinking. Connected delivery.</span></motion.div>
      <div className="gah-title-layout">
        <h1 id="gab-title"><motion.span {...entrance(.06)}>Different disciplines.</motion.span><motion.em {...entrance(.14)}>One shared direction.</motion.em></h1>
        <motion.div className="gah-brand-note" {...entrance(.22)} aria-label="Glow Ventures, since 2017">
          <svg viewBox={infinityViewBox} aria-hidden="true"><path d={infinityPaths.join(" ")} fillRule="evenodd" /></svg><span>Since 2017</span>
        </motion.div>
      </div>
      <motion.div className="gah-detail" {...entrance(.25)}>
        <p className="gah-belief">One team, from the first idea<br className="gah-desktop-break" /> to the final experience.</p>
        <div className="gah-copy"><p>We’re Glow Ventures, a full-service digital marketing agency bringing advertising, PR, SEO, content, creative and web development together. We work from a shared brief, so every part of your brand moves towards the same goals.</p><ButtonWithIcon asChild><Link to="/contact">Request a free consultation</Link></ButtonWithIcon></div>
      </motion.div>
      <motion.div className="gah-footer" {...entrance(.34)}><a href="#gab-journey-title"><span>Get to know our approach</span><ArrowDown size={16} aria-hidden="true" /></a><p>Strategy <span aria-hidden="true">/</span> Creativity <span aria-hidden="true">/</span> Technology</p></motion.div>
    </div>
  </section>;
}
