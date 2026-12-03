import { HOME_MOTION } from "./homeMotion";
import { Link } from "react-router-dom";
import { Zap, TrendingUp, Layers, Smile } from "lucide-react";
import Reveal from "../Reveal";
import { ButtonWithIcon } from "@/components/ui/button-witn-icon";
import "../../../styles/main-why-glow.css";

const benefits = [
  ["Easier.", "One team, one brief, one person to call.", Zap],
  ["More predictable.", "A ranked plan and regular reporting, so you know what's happening and why. Ad, search and website data are read together.", TrendingUp],
  ["Less stressful.", "No chasing four vendors or working out who owns what.", Layers],
  ["More fun.", "Good ideas get made, and you get to watch them work.", Smile],
];

export default function MainWhyGlow() {
  return <section className="main-why-glow" aria-labelledby="main-why-glow-title">
    <div className="why-glow-layout">
      <header className="why-glow-intro">
        <Reveal duration={HOME_MOTION.reveal} y={12}><p className="why-glow-eyebrow">WHY GLOW VENTURES</p></Reveal>
        <Reveal duration={HOME_MOTION.reveal} y={16} delay={.06}><h2 id="main-why-glow-title"><span className="why-glow-heading-lead">Growing a business is hard.</span><span className="why-glow-heading-promise">We make it a whole lot <em>easier,</em> more predictable, less stressful, and more fun.</span></h2></Reveal>
        <Reveal duration={HOME_MOTION.reveal} y={10} delay={.12}><div className="why-glow-action"><ButtonWithIcon asChild><Link to="/contact">Let's talk</Link></ButtonWithIcon></div></Reveal>
      </header>
      <ol className="why-glow-benefits">
        {benefits.map(([title, description, Icon], index) => <Reveal duration={HOME_MOTION.reveal} as="li" className="why-glow-benefit" key={title} delay={index * .06} y={10} amount={.2}>
          <span className="why-glow-icon" aria-hidden="true"><Icon strokeWidth={1.55}/></span>
          <div className="why-glow-benefit-copy"><h3>{title}</h3><p>{description}</p></div>
        </Reveal>)}
      </ol>
    </div>
  </section>;
}
