import { Link } from "react-router-dom";
import { Network, Compass, ShieldCheck, TrendingUp } from "lucide-react";
import Reveal from "./HomeReveal";
import { ButtonWithIcon } from "@/components/ui/button-witn-icon";
import "../../../styles/main-why-glow.css";

const benefits = [
  ["Everything connected", "Fewer handoffs. Clearer communication. Marketing, content, search and development working towards the same priorities.", Network],
  ["Focused decisions", "Recommendations shaped around your priorities, so time and budget go towards the work that matters.", Compass],
  ["Clear accountability", "One team takes responsibility for the work, from brief to delivery.", ShieldCheck],
  ["Built for growth", "Support that adapts as your priorities and opportunities change.", TrendingUp],
];

export default function MainWhyGlow() {
  return <section className="main-why-glow" aria-labelledby="main-why-glow-title">
    <div className="why-glow-layout">
      <header className="why-glow-intro">
        <Reveal duration={.45} y={12}><p className="why-glow-eyebrow">WHY GLOW VENTURES</p></Reveal>
        <Reveal duration={.45} y={16} delay={.06}><h2 id="main-why-glow-title"><span className="why-glow-heading-lead">Growing a business is hard.</span><span className="why-glow-heading-promise">The right expertise, with one team accountable for delivery.</span></h2></Reveal>
        <Reveal duration={.45} y={10} delay={.12}><div className="why-glow-action"><ButtonWithIcon asChild><Link to="/contact">Let's talk</Link></ButtonWithIcon></div></Reveal>
      </header>
      <ol className="why-glow-benefits" role="list">
        {benefits.map(([title, description, Icon], index) => <Reveal duration={.45} as="li" className="why-glow-benefit" key={title} delay={index * .035} y={10} amount={.2}>
          <span className="why-glow-index" aria-hidden="true">0{index + 1}</span>
          <div className="why-glow-benefit-copy"><h3>{title}</h3><p>{description}</p></div>
          <span className="why-glow-icon" aria-hidden="true"><Icon strokeWidth={1.55}/></span>
        </Reveal>)}
      </ol>
    </div>
  </section>;
}
