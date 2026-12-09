import { HOME_MOTION } from "./homeMotion";
import { Link } from "react-router-dom";
import Reveal from "./HomeReveal";
import { ButtonWithIcon } from "../../ui/button-witn-icon";
import KineticGrid from "../../ui/kinetic-grid";
import "../../../styles/main-final-cta.css";

export default function MainFinalCTA() {
  return <section className="main-final-cta" aria-labelledby="main-final-cta-title">
    <KineticGrid className="final-cta-grid" globalColor="monochrome">
    <div className="final-cta-content">
      <Reveal duration={HOME_MOTION.reveal} y={18}><h2 id="main-final-cta-title"><span>Tell us the number</span>{" "}<span>you want to <em>move.</em></span></h2></Reveal>
      <Reveal duration={HOME_MOTION.reveal} y={12} delay={.08}><p>Revenue, enquiries, search visibility or brand credibility. Tell us your priority, and we’ll discuss the right approach. The first call is free.</p></Reveal>
      <Reveal duration={HOME_MOTION.reveal} y={10} delay={.16}><div className="final-cta-actions">
        <ButtonWithIcon asChild className="final-cta-primary"><Link to="/contact">Request a free consultation</Link></ButtonWithIcon>
        <ButtonWithIcon asChild className="gv-icon-button--secondary final-cta-secondary"><Link to="/services">See our services</Link></ButtonWithIcon>
      </div></Reveal>
    </div>
    </KineticGrid>
  </section>;
}
