import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { homeCapabilities } from "./homeCapabilities";
import Reveal from "./HomeReveal";
import ArrowLink from "../ArrowLink";
import CapabilityTicker from "../motion/CapabilityTicker";

const areas = [
  { key: "pr", promise: "Get in front of the right people.", description: "Ads, social, PR and influencers." },
  { key: "seo", promise: "Be the answer when they search.", description: "Technical, local and content-led SEO." },
  { key: "content", promise: "Make something worth watching.", description: "Branding, scripts, shoots and edits." },
  { key: "development", promise: "A website that does its job.", description: "Websites, Shopify stores and landing pages." },
].map(item => ({ ...homeCapabilities.find(area => area.key === item.key), ...item }));

export default function MainServices() {
  return <section className="gv-section gv-section--stone gh-services" id="what-we-do" aria-labelledby="main-services-title">
    <div className="gv-wrap">
      <header className="gv-section-head">
        <div>
          <p className="gv-eyebrow">What we do</p>
          <h2 id="main-services-title" className="gv-h2">Whatever your brand needs next. <span className="gv-soft gv-soft--line">Under one roof.</span></h2>
        </div>
        <div className="gv-section-head__aside">
          <p className="gv-lead">Start with one service or bring several together. Either way, it’s one team working from one plan.</p>
          <ArrowLink to="/services">Explore services</ArrowLink>
        </div>
      </header>
      <ol className="gh-services__list">
        {areas.map(({ key, name, to, promise, description }, index) => <Reveal as="li" key={key} y={18} delay={index * .06} amount={.3}>
          <Link className="gh-service-row" to={to}>
            <span className="gh-service-row__n" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
            <span className="gh-service-row__main">
              <span className="gh-service-row__name">{name}</span>
              <span className="gh-service-row__promise">{promise}</span>
            </span>
            <span className="gh-service-row__detail"><span>{description}</span></span>
            <span className="gh-service-row__cta">
              <span className="gh-service-row__cta-label">Explore<span className="gv-sr-only"> {name}</span></span>
              <span className="gh-service-row__arrow" aria-hidden="true"><ArrowRight /></span>
            </span>
          </Link>
        </Reveal>)}
      </ol>
    </div>
    <CapabilityTicker />
  </section>;
}
