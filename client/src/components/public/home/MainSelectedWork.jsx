import Reveal from "./HomeReveal";
import ArrowLink from "../ArrowLink";
import CaseCard from "../work/CaseCard";
import { featuredCaseStudies } from "../../../data/caseStudies";

export default function MainSelectedWork() {
  if (featuredCaseStudies.length < 3) return null;
  const [feature, ...rest] = featuredCaseStudies;
  return <section className="gv-section gh-work" id="selected-work" aria-labelledby="selected-work-title">
    <div className="gv-wrap">
      <header className="gv-section-head">
        <Reveal y={14}>
          <p className="gv-eyebrow">Selected work</p>
          <h2 id="selected-work-title" className="gv-h2">Ideas, taken all the way <span className="gv-soft">to launch.</span></h2>
        </Reveal>
        <Reveal y={12} delay={.08} className="gv-section-head__aside">
          <p className="gv-lead">Recent projects, from a Shopify store and film releases to a five-tower launch in Palanpur.</p>
          <ArrowLink to="/work">All work</ArrowLink>
        </Reveal>
      </header>
      <div className="gh-work__grid">
        <Reveal y={20} amount={.15}><CaseCard study={feature} size="feature" /></Reveal>
        <div className="gh-work__stack">
          {rest.map((study, index) => <Reveal key={study.slug} y={20} delay={.08 + index * .08} amount={.15}><CaseCard study={study} size="compact" /></Reveal>)}
        </div>
      </div>
    </div>
  </section>;
}
