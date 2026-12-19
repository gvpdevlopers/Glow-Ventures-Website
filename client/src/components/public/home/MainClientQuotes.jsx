import Reveal from "./HomeReveal";
import ArrowLink from "../ArrowLink";
import ClientQuote from "../work/ClientQuote";
import { caseStudies } from "../../../data/caseStudies";

const quoted = caseStudies.filter(study => study.quote).slice(0, 3);

/** Client quotes from the case studies. Renders nothing until a case study has an approved quote. */
export default function MainClientQuotes() {
  if (quoted.length === 0) return null;
  return <section className="gv-section gh-quotes" aria-labelledby="main-quotes-title">
    <div className="gv-wrap">
      <header className="gv-section-head">
        <div>
          <p className="gv-eyebrow">Client words</p>
          <h2 id="main-quotes-title" className="gv-h2">In their words.</h2>
        </div>
      </header>
      <ul className={`gh-quotes__list gh-quotes__list--${quoted.length}`}>
        {quoted.map((study, index) => <Reveal as="li" key={study.slug} y={18} delay={index * .06} amount={.3}>
          <ClientQuote quote={study.quote} />
          <ArrowLink to={`/work/${study.slug}`}>See the project<span className="gv-sr-only">: {study.client}</span></ArrowLink>
        </Reveal>)}
      </ul>
    </div>
  </section>;
}
