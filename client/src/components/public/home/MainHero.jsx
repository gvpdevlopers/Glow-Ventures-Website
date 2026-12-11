import { useCallback, useState } from "react";
import HeroPreloader from "./HeroPreloader";
import { HOME_MOTION } from "./homeMotion";
import { Link } from "react-router-dom";
import { ArrowDown } from "lucide-react";
import { m as motion } from "framer-motion";
import { ButtonWithIcon } from "../../ui/button-witn-icon";
import InfinityLogo from "./InfinityLogo";
import useHomeMotion from "./useHomeMotion";
import "../../../styles/main-hero.css";

export default function MainHero() {
  const { compact, reduced } = useHomeMotion();
  const [ready, setReady] = useState(false);
  const revealHero = useCallback(() => setReady(true), []);
  const reveal = (delay, distance = 12) => ({
    initial: reduced ? false : { opacity: 0, y: compact ? Math.min(distance, 8) : distance },
    animate: ready || reduced ? { opacity: 1, y: 0 } : { opacity: 0, y: compact ? Math.min(distance, 8) : distance },
    transition: { duration: reduced ? 0 : compact ? .42 : .62, delay: reduced ? 0 : delay, ease: HOME_MOTION.ease },
  });
  return <section className="main-hero" aria-labelledby="main-hero-title">
    <HeroPreloader onReady={revealHero} />
    <InfinityLogo />
    <div className="main-hero-content">
      <motion.p className="main-hero-eyebrow" {...reveal(.02)}>SINCE 2017</motion.p>
      <h1 id="main-hero-title"><motion.span {...reveal(.08, 14)}>Good ideas.</motion.span>{" "}<motion.em {...reveal(.15, 14)}>Made to move.</motion.em></h1>
      {/* Reveal the supporting copy after the headline as the introduction resolves. */}
      <motion.p className="main-hero-description" {...reveal(.22, 10)}>Strategy, campaigns and digital experiences that take your business from first impression to next step.</motion.p>
      <motion.div className="main-hero-actions" {...reveal(.34)}>
        <ButtonWithIcon asChild><Link to="/contact">Request a free consultation</Link></ButtonWithIcon>
        <ButtonWithIcon asChild className="gv-icon-button--secondary main-hero-secondary"><Link to="/services">Explore what we do</Link></ButtonWithIcon>
      </motion.div>
    </div>
    <motion.div className="main-hero-scroll" {...reveal(.4, 6)}><a href="#main-clients-title"><span>Discover Glow Ventures</span><ArrowDown size={16} aria-hidden="true" /></a></motion.div>
  </section>;
}
