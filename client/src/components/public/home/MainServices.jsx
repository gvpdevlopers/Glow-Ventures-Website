import { useLayoutEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Megaphone, Search, Clapperboard, Code2 } from "lucide-react";
import { m as motion, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";
import { homeCapabilities } from "./homeCapabilities";
import { HOME_MOTION } from "./homeMotion";
import Reveal from "./HomeReveal";
import MobileDeck from "../MobileDeck";
import useHomeMotion from "./useHomeMotion";
import "../../../styles/main-services.css";

const disciplines = [
  { title: "Marketing & PR", statement: "Get in front of the right people.", description: "Advertising across Meta, Google and native channels, supported by social media management, PR and influencer outreach.", category: "pr", Icon: Megaphone, accent: "#748578" },
  { title: "SEO", statement: "Be the answer when they search.", description: "Keyword research, technical SEO and useful content that help customers find your business.", category: "seo", Icon: Search, accent: "#748395" },
  { title: "Content", statement: "Make something worth watching.", description: "From ideas and scripts to video production and campaign creative, we turn your message into content people want to watch.", category: "content", Icon: Clapperboard, accent: "#95816f" },
  { title: "Development", statement: "A website that does its job.", description: "Business websites and online stores built for clear navigation, usability and enquiries.", category: "development", Icon: Code2, accent: "#897b90" },
].map(item => {
  const capability = homeCapabilities.find(area => area.key === item.category);
  return { ...item, title: capability.name, to: capability.to };
});

// The outer wrapper unfolds with scroll; the inner surface owns hover movement.
function ServiceCard({ item, index, progress, reduce, compact }) {
  const spread = useTransform(progress, [index * .025, .9 + index * .025], [0, 1]);
  const x = useTransform(spread, value => `calc(var(--deck-gather-x, 0px) * ${1 - value})`);
  const y = useTransform(spread, value => `calc(var(--deck-gather-y, 0px) * ${1 - value} + var(--deck-rest-y, 0px) * ${value})`);
  const rotate = useTransform(spread, value => `calc(var(--deck-start-turn) * ${1 - value} + var(--deck-rest-turn) * ${value})`);
  const scale = useTransform(spread, [0, 1], [.94, 1]);
  const Icon = item.Icon;

  return <motion.div className="service-deck-position"
    style={{ "--service-index": index, "--service-accent": item.accent, x: reduce ? 0 : x, y: reduce ? 0 : y, rotate: reduce ? 0 : rotate, scale: reduce ? 1 : scale }}>
    <article id={`service-story-${item.category}`} className={`services-story-item services-card-${item.category}`} aria-labelledby={`service-label-${item.category}`}>
      <Reveal className="services-card-reveal" disabled={!compact} y={12} amount={.12} once={false}>
      <div className="services-card-top">
        <span className="services-card-icon"><Icon size={27} strokeWidth={1.5} aria-hidden="true"/></span>
        <span className="services-card-number" aria-hidden="true">0{index + 1}</span>
      </div>
      <h3 className="services-story-label" id={`service-label-${item.category}`}>{item.title}</h3>
      <p className="services-story-promise">{item.statement}</p>
      <p className="services-story-description">{item.description}</p>
      <Link className="services-story-link" to={item.to} aria-label={`Explore ${item.title} services`}>Explore services<span><ArrowRight size={18} aria-hidden="true"/></span></Link>
      </Reveal>
    </article>
  </motion.div>;
}

export default function MainServices() {
  const deck = useRef(null);
  const reduce = useReducedMotion();
  const { compact } = useHomeMotion();
  const { scrollYProgress: entrance } = useScroll({ target: deck, offset: ["start 95%", "start 24%"] });
  const { scrollYProgress: departure } = useScroll({ target: deck, offset: ["end 45%", "end -10%"] });
  // Open on arrival, hold while reading, then gather again on departure.
  // The same scroll path naturally unfolds the deck when returning from below.
  const spread = useTransform([entrance, departure], ([arrival, leaving]) => Math.min(arrival, 1 - leaving));
  const progress = useSpring(spread, { stiffness: 160, damping: 32, mass: .45, restDelta: .001 });

  useLayoutEffect(() => {
    const root = deck.current;
    if (!root) return;
    const cards = [...root.querySelectorAll(".service-deck-position")];
    // Measure the grid's untransformed boxes so zoom and wrapping never alter
    // the intended centre of the deck. No React renders during scrolling.
    const measure = () => cards.forEach((card, index) => {
      const x = root.clientWidth / 2 - card.offsetLeft - card.offsetWidth / 2 + (index - 1.5) * 10;
      const y = root.clientHeight / 2 - card.offsetTop - card.offsetHeight / 2 + (index - 1.5) * 7;
      card.style.setProperty("--deck-gather-x", `${x}px`);
      card.style.setProperty("--deck-gather-y", `${y}px`);
    });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    cards.forEach(card => observer.observe(card));
    return () => observer.disconnect();
  }, []);

  return <section className="main-services" id="what-we-do" aria-labelledby="main-services-title">
    <div className="services-story-stage">
      <div className="services-story-layout">
        <header className="services-story-intro">
          <Reveal duration={HOME_MOTION.reveal} y={12}><p className="services-story-eyebrow">WHAT WE DO</p></Reveal>
          <Reveal duration={HOME_MOTION.reveal} delay={.06} y={12}><h2 id="main-services-title">Everything that moves <span className="home-heading-highlight">your brand forward.</span></h2></Reveal>
          <Reveal duration={HOME_MOTION.reveal} delay={.12} y={12}><p className="services-story-summary">Featured capabilities across marketing, PR, search, content, creative and web development. Explore our services for the full offering.</p></Reveal>
        </header>
        <MobileDeck className="services-deck" ref={deck} label="Featured services">
          {disciplines.map((item, index) => <ServiceCard key={item.category} item={item} index={index} progress={progress} reduce={reduce} compact={compact}/>)}
        </MobileDeck>
      </div>
    </div>
  </section>;
}
