import { HOME_MOTION } from "./homeMotion";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ButtonWithIcon } from "../../ui/button-witn-icon";
import InfinityLogo from "./InfinityLogo";
import "../../../styles/main-hero.css";

export default function MainHero() {
  const reduceMotion = useReducedMotion();
  const reveal = (delay) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: HOME_MOTION.reveal, delay: reduceMotion ? 0 : delay, ease: HOME_MOTION.ease },
  });
  return <section className="main-hero" aria-labelledby="main-hero-title">
    <InfinityLogo />
    <div className="main-hero-content">
      <motion.p className="main-hero-eyebrow" {...reveal(.02)}>GLOW VENTURES · SINCE 2017</motion.p>
      <motion.h1 id="main-hero-title" {...reveal(.10)}><span>We make brands</span>{" "}<em>impossible to overlook.</em></motion.h1>
      <motion.p className="main-hero-description" {...reveal(.20)}>Bringing strategy, marketing, PR, SEO, content and technology together to build stronger brands, increase visibility and accelerate business growth.</motion.p>
      <motion.div className="main-hero-actions" {...reveal(.28)}>
        <ButtonWithIcon asChild><Link to="/contact">Book a free consultation</Link></ButtonWithIcon>
        <ButtonWithIcon asChild className="gv-icon-button--secondary main-hero-secondary"><Link to="/services">Explore what we do</Link></ButtonWithIcon>
      </motion.div>
    </div>
  </section>;
}
