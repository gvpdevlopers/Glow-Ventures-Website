import { useRef } from "react";
import { Link } from "react-router-dom";
import { m as motion, useScroll, useTransform } from "framer-motion";
import { ButtonWithIcon } from "../../ui/button-witn-icon";
import InfinityLogo from "./InfinityLogo";
import LogoMarquee from "./LogoMarquee";
import useHomeMotion from "./useHomeMotion";
import "../../../styles/main-hero.css";

export default function MainHero() {
  const { reduced } = useHomeMotion();
  const ref = useRef(null);
  // As the hero scrolls away, the copy eases back and dims, like a page turning.
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, -90]);
  const scale = useTransform(scrollYProgress, [0, 1], [1, .94]);
  const opacity = useTransform(scrollYProgress, [0, .8], [1, 0]);
  // The entrance is CSS (.gx-enter) so it plays from the prerendered first paint.
  const enter = (delay, rise = 14) => ({ className: "gx-enter", style: { "--gx-delay": `${delay}s`, "--gx-rise": `${rise}px` } });
  return <section ref={ref} className="main-hero gh-hero" aria-labelledby="main-hero-title">
    <InfinityLogo />
    <motion.div className="main-hero-content" style={reduced ? undefined : { y, scale, opacity }}>
      <p className="gh-hero__eyebrow gx-enter" style={enter(0, 8).style}><span>Marketing, PR &amp; digital</span></p>
      <h1 id="main-hero-title"><span {...enter(.05)}>Good ideas.</span>{" "}<em {...enter(.14)}>Made to move.</em></h1>
      <p className="main-hero-description">A marketing, PR and digital agency from Ahmedabad and Palanpur. One team for your ads, content, search and website, so every channel pulls in the same direction.</p>
      <div className="main-hero-actions">
        <ButtonWithIcon asChild><Link to="/contact">Request a free consultation</Link></ButtonWithIcon>
        <ButtonWithIcon asChild className="gv-icon-button--secondary main-hero-secondary"><Link to="/work">See our work</Link></ButtonWithIcon>
      </div>
    </motion.div>
    <LogoMarquee />
  </section>;
}
