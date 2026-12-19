import { useRef } from "react";
import { Link, useParams } from "react-router-dom";
import { m as motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import Reveal from "../components/public/home/HomeReveal";
import ArrowLink from "../components/public/ArrowLink";
import ClientQuote from "../components/public/work/ClientQuote";
import MainFinalCTA from "../components/public/home/MainFinalCTA";
import { caseStudies, getCaseStudy } from "../data/caseStudies";
import "../styles/work.css";

function NotFound() {
  return <section className="gv-page-hero">
    <div className="gv-wrap">
      <p className="gv-eyebrow">Work</p>
      <h1 className="gv-page-hero__title">We couldn’t find that project.</h1>
      <p className="gv-page-hero__lead">It may have moved. The full list of projects is on the work page.</p>
      <ArrowLink to="/work">See all work</ArrowLink>
    </div>
  </section>;
}

export default function WorkDetail() {
  const { slug } = useParams();
  const study = getCaseStudy(slug);
  const reduceMotion = useReducedMotion();
  const coverRef = useRef(null);
  const { scrollYProgress } = useScroll({ target: coverRef, offset: ["start end", "end start"] });
  const scale = useTransform(scrollYProgress, [0, .5], [1.08, 1]);
  if (!study) return <NotFound />;

  const index = caseStudies.indexOf(study);
  const next = caseStudies[(index + 1) % caseStudies.length];
  const gallery = study.gallery.filter(image => image.src !== study.cover.src);
  const facts = [["Client", study.client], ["Sector", study.sector], ["Location", study.location], ["Services", study.services.join(", ")]];

  return <article className="gw-page gw-detail">
    <header className="gv-page-hero gw-detail__hero">
      <div className="gv-wrap">
        <Link to="/work" className="gw-back"><ArrowLeft aria-hidden="true" /> All work</Link>
        <Reveal y={24}><h1 className="gv-page-hero__title gw-detail__title">{study.title}</h1></Reveal>
        <p className="gv-page-hero__lead">{study.summary}</p>
        <dl className="gw-facts">
          {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        {study.links?.length > 0 && <ul className="gw-links" aria-label="Project links">
          {study.links.map(link => <li key={link.href}><a href={link.href} target="_blank" rel="noopener noreferrer">{link.label}<ArrowUpRight aria-hidden="true" /><span className="gv-sr-only"> (opens in a new tab)</span></a></li>)}
        </ul>}
      </div>
    </header>

    <div className="gv-wrap gv-gutter">
      <figure ref={coverRef} className="gw-detail__cover">
        <motion.img src={study.cover.src} srcSet={study.cover.srcSet} sizes="(min-width: 1360px) 1280px, 100vw" width={study.cover.width} height={study.cover.height}
          alt={study.cover.alt} fetchPriority="high" style={reduceMotion ? undefined : { scale }} />
      </figure>
    </div>

    <section className="gv-section gw-story" aria-label="Project story">
      <div className="gv-wrap">
        {study.facts?.length > 0 && <div className="gw-story__row">
          <h2 className="gw-story__label">At a glance</h2>
          <dl className="gw-story__body gw-glance">
            {study.facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>
        </div>}
        <div className="gw-story__row">
          <h2 className="gw-story__label">The challenge</h2>
          <Reveal y={16} className="gw-story__body"><p className="gw-story__lead">{study.challenge}</p></Reveal>
        </div>
        <div className="gw-story__row">
          <h2 className="gw-story__label">What we did</h2>
          <ol className="gw-story__body gw-approach">
            {study.approach.map((item, step) => <Reveal as="li" key={item} y={16} delay={step * .05}>
              <span className="gw-approach__n" aria-hidden="true">{String(step + 1).padStart(2, "0")}</span>
              <p>{item}</p>
            </Reveal>)}
          </ol>
        </div>
        <div className="gw-story__row">
          <h2 className="gw-story__label">What we delivered</h2>
          <ul className="gw-story__body gw-deliverables">
            {study.deliverables.map(item => <li key={item}>{item}</li>)}
          </ul>
        </div>
        {study.outcomes.length > 0 && <div className="gw-story__row">
          <h2 className="gw-story__label">Results</h2>
          <ul className="gw-story__body gw-outcomes">
            {study.outcomes.map(item => <li key={item.label}><strong>{item.value}</strong><span>{item.label}</span>{item.note && <small>{item.note}</small>}</li>)}
          </ul>
        </div>}
        {study.quote && <div className="gw-story__row">
          <h2 className="gw-story__label">In their words</h2>
          <Reveal y={16} className="gw-story__body"><ClientQuote quote={study.quote} /></Reveal>
        </div>}
      </div>
    </section>

    {gallery.length > 0 && <section className="gw-gallery" aria-label="Project images">
      <div className="gv-wrap gw-gallery__grid">
        {gallery.map(image => <figure key={image.src} className="gv-photo-host"><div className="gv-photo"><img src={image.src} srcSet={image.srcSet} sizes="(min-width: 900px) 50vw, 100vw" width={image.width} height={image.height} alt={image.alt} loading="lazy" decoding="async" /></div></figure>)}
      </div>
    </section>}

    <nav className="gv-section gv-section--stone gw-next" aria-label="Next project">
      <div className="gv-wrap">
        <Link to={`/work/${next.slug}`} className="gw-next__link gv-photo-host">
          <span className="gw-next__text">
            <span className="gv-eyebrow">Next project</span>
            <span className="gw-next__title">{next.title}</span>
            <span className="gw-next__meta">{next.sector} / {next.client}</span>
          </span>
          <span className="gw-next__media gv-photo"><img src={next.cover.srcSet ? next.cover.src.replace(".webp", "-800.webp") : next.cover.src} width={800} height={Math.round(800 * next.cover.height / next.cover.width)} alt="" loading="lazy" decoding="async" /></span>
          <span className="gw-next__arrow" aria-hidden="true"><ArrowRight /></span>
        </Link>
      </div>
    </nav>

    <MainFinalCTA id="work-detail-cta-title" heading={<><span>Planning something</span> <span><em>similar?</em></span></>}
      description="Share the goal, the timeline and what’s been tried. We’ll come back with a clear first step." />
  </article>;
}
