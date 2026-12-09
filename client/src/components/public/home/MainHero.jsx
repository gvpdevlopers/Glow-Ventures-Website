import { HOME_MOTION } from "./homeMotion";
import { Link } from "react-router-dom";
import { m as motion } from "framer-motion";
import { ButtonWithIcon } from "../../ui/button-witn-icon";
import InfinityLogo from "./InfinityLogo";
import useHomeMotion from "./useHomeMotion";
import "../../../styles/main-hero.css";

export default function MainHero() {
  const { compact, reduced } = useHomeMotion();
  const reveal = (delay, distance = 12) => ({
    initial: reduced ? false : { opacity: 0, y: compact ? Math.min(distance, 8) : distance },
    animate: { opacity: 1, y: 0 },
    transition: { duration: reduced ? 0 : compact ? .42 : .62, delay: reduced ? 0 : delay, ease: HOME_MOTION.ease },
  });
  return <section className="main-hero" aria-labelledby="main-hero-title">
    <InfinityLogo />
    <div className="main-hero-content">
      <motion.p className="main-hero-eyebrow" {...reveal(.02)}>SINCE 2017</motion.p>
      <h1 id="main-hero-title"><motion.span {...reveal(.08, 14)}>We make brands</motion.span>{" "}<motion.em {...reveal(.15, 14)}>impossible to overlook.</motion.em></h1>
      {/* Keep essential copy readable on first paint; retain its small upward entrance. */}
      <motion.p className="main-hero-description" initial={reduced ? false : { y: compact ? 8 : 12 }} animate={{ y: 0 }} transition={{ duration: reduced ? 0 : compact ? .42 : .62, ease: HOME_MOTION.ease }}>We’re a full-service digital marketing agency covering advertising, PR, SEO, content, creative and web development.</motion.p>
      <motion.div className="main-hero-actions" {...reveal(.28)}>
        <ButtonWithIcon asChild><Link to="/contact">Request a free consultation</Link></ButtonWithIcon>
        <ButtonWithIcon asChild className="gv-icon-button--secondary main-hero-secondary"><Link to="/services">Explore what we do</Link></ButtonWithIcon>
      </motion.div>
    </div>
  </section>;
}
