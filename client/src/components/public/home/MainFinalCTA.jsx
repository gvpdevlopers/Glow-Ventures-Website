import { Link } from "react-router-dom";
import Reveal from "./HomeReveal";
import KineticGrid from "../../ui/kinetic-grid";
import { ButtonWithIcon } from "../../ui/button-witn-icon";
import "../../../styles/main-final-cta.css";

export default function MainFinalCTA({
  id = "main-final-cta-title",
  heading = <><span>Tell us the number</span>{" "}<span>you want to <em>move.</em></span></>,
  description = "Revenue, enquiries, search visibility or brand credibility. Tell us your priority, and we’ll discuss the right approach. The first call is free.",
  className = "",
  buttonLabel = "Request a free consultation",
}) {
  return <section className={`main-final-cta${className ? ` ${className}` : ""}`} aria-labelledby={id}>
    <KineticGrid className="final-cta-grid final-cta-grid--quiet">
    <div className="final-cta-content">
      <Reveal duration={.45} y={18}><h2 id={id}>{heading}</h2></Reveal>
      <Reveal duration={.45} y={12} delay={.08}><p>{description}</p></Reveal>
      <Reveal duration={.45} y={10} delay={.16}><div className="final-cta-actions">
        <ButtonWithIcon asChild className="final-cta-primary"><Link to="/contact">{buttonLabel}</Link></ButtonWithIcon>

      </div></Reveal>
    </div>
    </KineticGrid>
  </section>;
}
