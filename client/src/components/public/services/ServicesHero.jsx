import { Link } from "react-router-dom";
import BrandIntroHero from "../BrandIntroHero";
import { ButtonWithIcon } from "../../ui/button-witn-icon";

export default function ServicesHero() {
  return <BrandIntroHero
    id="services-hero-title"
    className="gvs-hero"
    eyebrow="Our services"
    title="The right expertise."
    highlight="For your next move."
    description="Explore marketing, PR, search, content and digital services shaped around what your business needs next."
    actions={<ButtonWithIcon asChild><Link to="/contact">Request a free consultation</Link></ButtonWithIcon>}
  />;
}
