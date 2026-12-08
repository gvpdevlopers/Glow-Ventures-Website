import { HOME_MOTION } from "./homeMotion";
import { Link } from "react-router-dom";
import { Network, Compass, ShieldCheck, TrendingUp } from "lucide-react";
import Reveal from "./HomeReveal";
import { ButtonWithIcon } from "@/components/ui/button-witn-icon";
import "../../../styles/main-why-glow.css";

const benefits = [
  ["Everything connected", "Marketing, SEO, PR, content and development working towards the same goals.", Network, "#74857b"],
  ["Strategy before execution", "Every activity has a purpose, a direction and a measurable objective.", Compass, "#7f8794"],
  ["Clear accountability", "One team that understands the bigger picture and takes ownership of the work.", ShieldCheck, "#918274"],
  ["Built for growth", "An approach that evolves with your business, changing priorities and opportunities.", TrendingUp, "#7b8b79"],
];

export default function MainWhyGlow() {
  return <section className="main-why-glow" aria-labelledby="main-why-glow-title">
    <div className="why-glow-layout">
      <header className="why-glow-intro">
        <Reveal duration={HOME_MOTION.reveal} y={12}><p className="why-glow-eyebrow">WHY GLOW VENTURES</p></Reveal>
        <Reveal duration={HOME_MOTION.reveal} y={16} delay={.06}><h2 id="main-why-glow-title"><span className="why-glow-heading-lead home-heading-highlight">Growing a business is hard.</span><span className="why-glow-heading-promise home-heading-highlight">We make it a whole lot <em>easier,</em> more predictable, less stressful, and more fun.</span></h2></Reveal>
        <Reveal duration={HOME_MOTION.reveal} y={10} delay={.12}><div className="why-glow-action"><ButtonWithIcon asChild><Link to="/contact">Let's talk</Link></ButtonWithIcon></div></Reveal>
      </header>
      <ol className="why-glow-benefits" role="list">
        {benefits.map(([title, description, Icon, accent], index) => <Reveal duration={HOME_MOTION.reveal} as="li" className="why-glow-benefit" key={title} delay={index * .06} y={10} amount={.2}>
          <span className="why-glow-index" aria-hidden="true">0{index + 1}</span>
          <div className="why-glow-benefit-copy"><h3>{title}</h3><p>{description}</p></div>
          <span className="why-glow-icon" style={{ "--benefit-accent": accent }} aria-hidden="true"><Icon strokeWidth={1.55}/></span>
        </Reveal>)}
      </ol>
    </div>
  </section>;
}
