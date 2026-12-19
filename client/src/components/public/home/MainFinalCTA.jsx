import { Link } from "react-router-dom";
import { Mail, Phone } from "lucide-react";
import Reveal from "./HomeReveal";
import { ButtonWithIcon } from "../../ui/button-witn-icon";
import useSpotlight from "../motion/useSpotlight";

export default function MainFinalCTA({
  id = "main-final-cta-title",
  heading = <><span>Tell us what you’re</span> <span><em>working on.</em></span></>,
  description = "A launch, a slow quarter, a website that isn’t pulling its weight. Share where you are, and we’ll suggest a useful first step.",
  className = "",
  buttonLabel = "Request a free consultation",
  eyebrow = "Ready when you are",
}) {
  const spotlight = useSpotlight();
  return <section className={`gv-section gh-cta${className ? ` ${className}` : ""}`} aria-labelledby={id}>
    <div className="gv-wrap">
      <Reveal y={24} amount={.2} className="gh-cta__panel gx-spot" onPointerMove={spotlight}>
        <div className="gh-cta__main">
          <p className="gv-eyebrow">{eyebrow}</p>
          <h2 id={id} className="gh-cta__title">{heading}</h2>
          <p className="gh-cta__description">{description}</p>
          <div className="gh-cta__actions"><ButtonWithIcon asChild className="gh-cta__button"><Link to="/contact#contact-form">{buttonLabel}</Link></ButtonWithIcon></div>
        </div>
        <div className="gh-cta__aside">
          <div className="gh-cta__contact">
            <a href="mailto:team@glowventures.org"><Mail aria-hidden="true" />team@glowventures.org</a>
            <a href="tel:+919499555444"><Phone aria-hidden="true" />+91 94995 55444</a>
          </div>
        </div>
      </Reveal>
    </div>
  </section>;
}
