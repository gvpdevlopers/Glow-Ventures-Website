import { Link } from "react-router-dom";
import BrandIntroHero from "../BrandIntroHero";
import { ButtonWithIcon } from "../../ui/button-witn-icon";

export default function AboutHero() {
  return <BrandIntroHero id="gab-title" className="gah-hero" eyebrow="About Glow Ventures" title="Different minds." highlight="Shared ambition."
    description="A team of marketers, creatives and developers who ask good questions, challenge assumptions and care about the work they put into the world."
    detail={"Palanpur, Gujarat \u00b7 Since 2017"}
    actions={<ButtonWithIcon asChild><Link to="/contact">Let's talk</Link></ButtonWithIcon>} />;
}
