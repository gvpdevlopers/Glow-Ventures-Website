import BrandIntroHero from "../BrandIntroHero";
import { ButtonWithIcon } from "../../ui/button-witn-icon";

export default function ContactHero() {
  return <BrandIntroHero id="gvc-title" className="gvc-hero" eyebrow="Contact Glow Ventures" title="Let's start a" highlight="conversation."
    description="A new campaign, a fresh direction or a question about where to begin. Tell us what you have in mind."
    actions={<><ButtonWithIcon asChild><a href="#contact-form">Send an enquiry</a></ButtonWithIcon><ButtonWithIcon asChild className="gv-icon-button--secondary"><a href="tel:+919499555444">Call +91 94995 55444</a></ButtonWithIcon></>} />;
}
