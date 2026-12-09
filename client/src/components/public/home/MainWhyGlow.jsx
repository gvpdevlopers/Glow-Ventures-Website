import { useRef } from "react";
import useWhyGlowProgress from "./useWhyGlowProgress";
import { HOME_MOTION } from "./homeMotion";
import { Link } from "react-router-dom";
import { Network, Compass, ShieldCheck, TrendingUp } from "lucide-react";
import Reveal from "./HomeReveal";
import { ButtonWithIcon } from "@/components/ui/button-witn-icon";
import "../../../styles/main-why-glow.css";

const benefits = [
  ["Everything connected", "Consistent messaging across your campaigns, content, search presence and website.", Network],
  ["Strategy before execution", "Clear priorities and measurable objectives before the work begins.", Compass],
  ["Clear accountability", "One team takes responsibility for the work, from brief to delivery.", ShieldCheck],
  ["Built for growth", "Support that adapts as your priorities and opportunities change.", TrendingUp],
];

export default function MainWhyGlow() {
  const section = useRef(null);
  useWhyGlowProgress(section);
  return <section ref={section} className="main-why-glow" aria-labelledby="main-why-glow-title">
    <div className="why-glow-layout">
      <header className="why-glow-intro">
        <Reveal duration={HOME_MOTION.reveal} y={12}><p className="why-glow-eyebrow">WHY GLOW VENTURES</p></Reveal>
        <Reveal duration={HOME_MOTION.reveal} y={16} delay={.06}><h2 id="main-why-glow-title"><span className="why-glow-heading-lead home-heading-highlight">Growing a business is hard.</span><span className="why-glow-heading-promise home-heading-highlight">One team connects <em>strategy,</em> marketing and delivery around the goals you set.</span></h2></Reveal>
        <Reveal duration={HOME_MOTION.reveal} y={10} delay={.12}><div className="why-glow-action"><ButtonWithIcon asChild><Link to="/contact">Let's talk</Link></ButtonWithIcon></div></Reveal>
      </header>
      <ol className="why-glow-benefits" role="list">
        {benefits.map(([title, description, Icon], index) => <Reveal duration={HOME_MOTION.reveal} as="li" className="why-glow-benefit" key={title} delay={index * .06} y={10} amount={.2}>
          <span className="why-glow-index" aria-hidden="true">0{index + 1}</span>
          <div className="why-glow-benefit-copy"><h3>{title}</h3><p>{description}</p></div>
          <span className="why-glow-icon" aria-hidden="true"><Icon strokeWidth={1.55}/></span>
        </Reveal>)}
      </ol>
    </div>
  </section>;
}
