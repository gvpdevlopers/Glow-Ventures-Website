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
    transition: { duration: .65, delay: reduceMotion ? 0 : delay, ease: [.22, 1, .36, 1] },
  });
  return <section className="main-hero" aria-labelledby="main-hero-title">
    <InfinityLogo />
    <div className="main-hero-content">
      <motion.p className="main-hero-eyebrow" {...reveal(.02)}>GLOW VENTURES · SINCE 2017</motion.p>
      <motion.h1 id="main-hero-title" {...reveal(.10)}><span>Be seen. Be found.</span><em>Be chosen.</em></motion.h1>
      <motion.p className="main-hero-description" {...reveal(.20)}>Glow Ventures brings marketing, PR, SEO, content and web development together under one strategy — so every touchpoint works towards making your business more visible, discoverable and trusted.</motion.p>
      <motion.div className="main-hero-actions" {...reveal(.28)}>
        <ButtonWithIcon asChild><Link to="/contact">Book a free consultation</Link></ButtonWithIcon>
        <ButtonWithIcon asChild className="main-hero-secondary"><Link to="/services">See our services</Link></ButtonWithIcon>
      </motion.div>
    </div>
  </section>;
}
