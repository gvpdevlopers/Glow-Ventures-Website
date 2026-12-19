import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import Reveal from "../home/HomeReveal";
import ArrowLink from "../ArrowLink";
import CaseCard from "./CaseCard";
import { getCaseStudy } from "../../../data/caseStudies";
import { clientGroupsForService } from "../../../data/clientWork";
import "../../../styles/work.css";

// Hand-picked so each service page leads with its strongest, most relevant projects.
const picks = {
  "Digital Marketing & PR": ["entertainment-and-brand-pr", "swagat-anmol-residences", "8mm-premium-audio-store"],
  "SEO & Search Visibility": ["the-cove-pelican-waters-seo", "8mm-premium-audio-store"],
  "Content & Creative": ["shoots-reels-and-ads-palanpur", "sr-properties-palanpur", "swagat-anmol-residences"],
  "Web Development & Technology": ["8mm-premium-audio-store", "s9-sarvoday-doctor-park", "swagat-anmol-residences"],
};

export default function ServiceWork({ service, id }) {
  const studies = (picks[service] ?? []).map(getCaseStudy).filter(Boolean);
  if (!studies.length) return null;
  const names = [...new Map(clientGroupsForService(service).flatMap(group => group.clients).map(client => [client.name, client])).values()];
  return <section className="gv-section gw-service-work" aria-labelledby={id}>
    <div className="gv-wrap">
      <header className="gv-section-head">
        <Reveal y={14}>
          <p className="gv-eyebrow">Recent work</p>
          <h2 id={id} className="gv-h2">See it working <span className="gv-soft">for real brands.</span></h2>
        </Reveal>
        <Reveal y={12} delay={.08} className="gv-section-head__aside">
          <p className="gv-lead">A few projects where {service} played a leading part.</p>
          <ArrowLink to="/work">All work</ArrowLink>
        </Reveal>
      </header>
      <ul className={`gw-service-work__grid gw-service-work__grid--${studies.length}`}>
        {studies.map((study, index) => <Reveal as="li" key={study.slug} y={20} delay={index * .08} amount={.15}><CaseCard study={study} /></Reveal>)}
      </ul>
      {names.length > 0 && <Reveal y={12} className="gw-service-work__clients">
        <p>Clients in this area</p>
        <ul>
          {names.map(client => <li key={client.name}>{client.case
            ? <Link to={`/work/${client.case}`}>{client.name}</Link>
            : client.href ? <a href={client.href} target="_blank" rel="noopener noreferrer">{client.name}<ArrowUpRight aria-hidden="true" /><span className="gv-sr-only"> (opens in a new tab)</span></a>
            : <span>{client.name}</span>}</li>)}
        </ul>
      </Reveal>}
    </div>
  </section>;
}
