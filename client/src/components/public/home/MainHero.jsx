import { HOME_MOTION } from "./homeMotion";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ButtonWithIcon } from "../../ui/button-witn-icon";
import InfinityLogo from "./InfinityLogo";
import useHomeMotion from "./useHomeMotion";
import "../../../styles/main-hero.css";

export default function MainHero() {
  const { compact, reduced } = useHomeMotion();
  const reveal = (delay, distance = 12) => ({
    initial: reduced ? false : { opacity: 0, y: compact ? Math.min(distance, 8) : distance },
    animate: { opacity: 1, y: 0 },
    transition: { duration: reduced ? 0 : compact ? HOME_MOTION.compactReveal : HOME_MOTION.reveal, delay: reduced ? 0 : delay, ease: HOME_MOTION.ease },
  });
  return <section className="main-hero" aria-labelledby="main-hero-title">
    <InfinityLogo />
    <div className="main-hero-content">
      <motion.p className="main-hero-eyebrow" {...reveal(.02)}>GLOW VENTURES · SINCE 2017</motion.p>
      <h1 id="main-hero-title"><motion.span {...reveal(.10, 18)}>We make brands</motion.span>{" "}<motion.em {...reveal(.18, 18)}>impossible to overlook.</motion.em></h1>
      <motion.p className="main-hero-description" {...reveal(.28)}>Glow Ventures is a full-service digital marketing agency bringing strategy, advertising, PR, SEO, content, creative and web technology together to help your business build visibility, earn trust and grow.</motion.p>
      <motion.div className="main-hero-actions" {...reveal(.36)}>
        <ButtonWithIcon asChild><Link to="/contact">Book a free consultation</Link></ButtonWithIcon>
        <ButtonWithIcon asChild className="gv-icon-button--secondary main-hero-secondary"><Link to="/services">Explore what we do</Link></ButtonWithIcon>
      </motion.div>
    </div>
  </section>;
}
