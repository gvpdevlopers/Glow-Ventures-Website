import InfinityLogo from "../home/InfinityLogo";
import { Link } from "react-router-dom";
import { m as motion, useReducedMotion } from "framer-motion";
import { ArrowDown } from "lucide-react";
import { ButtonWithIcon } from "../../ui/button-witn-icon";
import "../../../styles/about-intro-hero.css";

export default function AboutHero() {
  const reduced = useReducedMotion();
  const entrance = delay => ({
    initial: reduced ? false : { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: reduced ? 0 : .65, delay: reduced ? 0 : delay, ease: [.22, 1, .36, 1] },
  });
  return <section className="gah-hero" aria-labelledby="gab-title">
    <motion.div className="gah-watermark" aria-hidden="true" initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : 1.1, ease: [.22, 1, .36, 1] }}><InfinityLogo /></motion.div>
    <div className="gah-inner">
      <div className="gah-content">
        <motion.p className="gah-eyebrow" {...entrance(0)}>About Glow Ventures</motion.p>
        <h1 id="gab-title"><motion.span {...entrance(.06)}>Different minds.</motion.span><motion.em {...entrance(.14)}>Shared ambition.</motion.em></h1>
        <motion.div className="gah-copy" {...entrance(.22)}>
          <p>A team of marketers, creatives and developers who ask good questions, challenge assumptions and care about the work they put into the world.</p>
          <p className="gah-location">Palanpur, Gujarat · Since 2017</p>
          <ButtonWithIcon asChild><Link to="/contact">Let's talk</Link></ButtonWithIcon>
        </motion.div>
      </div>
      <motion.div className="gah-footer" {...entrance(.3)}><a href="#gab-founder-title"><span>Discover our approach</span><ArrowDown size={16} aria-hidden="true" /></a></motion.div>
    </div>
  </section>;
}
