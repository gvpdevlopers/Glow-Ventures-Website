import BrandIntroHero from "../BrandIntroHero";
import { ButtonWithIcon } from "../../ui/button-witn-icon";

export default function ContactHero() {
  return <BrandIntroHero id="gvc-title" className="gvc-hero" eyebrow="Say hello" title="Tell us what you’re" highlight="working on."
    description="A launch, a slow quarter or a website that isn’t pulling its weight. Share where you are and we’ll come back with a useful first step."
    actions={<><ButtonWithIcon asChild><a href="#contact-form">Send an enquiry</a></ButtonWithIcon><ButtonWithIcon asChild className="gv-icon-button--secondary"><a href="tel:+919499555444">Call +91 94995 55444</a></ButtonWithIcon></>} />;
}
