import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";

export default function CaseCard({ study, size = "default", headingLevel = 3, eager = false }) {
  const Heading = `h${headingLevel}`;
  return <article className={`gw-case gw-case--${size}`}>
    <Link to={`/work/${study.slug}`} className="gw-case__link gv-photo-host" aria-labelledby={`view-${study.slug} case-${study.slug}`}>
      <div className="gw-case__media gv-photo">
        <img src={study.cover.src} srcSet={study.cover.srcSet} sizes={size === "feature" || size === "wide" ? "(min-width: 1024px) 58vw, 100vw" : "(min-width: 1024px) 34vw, 100vw"}
          width={study.cover.width} height={study.cover.height} alt={study.cover.alt} loading={eager ? "eager" : "lazy"} decoding="async" />
        <span className="gw-case__view" id={`view-${study.slug}`}>View case <ArrowUpRight aria-hidden="true" /></span>
      </div>
      <div className="gw-case__body">
        <p className="gw-case__meta"><span>{study.sector}</span><span>{study.client}</span></p>
        <Heading id={`case-${study.slug}`} className="gw-case__title">{study.title}</Heading>
        {study.outcomes?.[0] && <p className="gw-case__result"><strong>{study.outcomes[0].value}</strong> {study.outcomes[0].label}</p>}
        <p className="gw-case__services">{study.services.join(" · ")}</p>
      </div>
    </Link>
  </article>;
}
