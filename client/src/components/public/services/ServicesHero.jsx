import { Link } from "react-router-dom";
import BrandIntroHero from "../BrandIntroHero";
import { ButtonWithIcon } from "../../ui/button-witn-icon";

export default function ServicesHero() {
  return <BrandIntroHero
    id="services-hero-title"
    className="gvs-hero"
    eyebrow="What we do"
    title="Pick a starting point."
    highlight="We’ll connect the rest."
    description="Strategy, ads, PR, influencers, content, branding, SEO and websites. Start with one, or let one team bring them together."
    detail="Free first consultation"
    actions={<><ButtonWithIcon asChild><Link to="/contact">Request a free consultation</Link></ButtonWithIcon><ButtonWithIcon asChild className="gv-icon-button--secondary"><Link to="/services?category=all#service-catalogue">See services &amp; prices</Link></ButtonWithIcon></>}
  />;
}
