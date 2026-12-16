import { useMemo, useState } from "react";
import { AnimatePresence, m as motion, useReducedMotion } from "framer-motion";
import Reveal from "../components/public/home/HomeReveal";
import CaseCard from "../components/public/work/CaseCard";
import MainFinalCTA from "../components/public/home/MainFinalCTA";
import { caseStudies } from "../data/caseStudies";
import "../styles/work.css";

const ALL = "All work";

export default function Work() {
  const reduceMotion = useReducedMotion();
  const [filter, setFilter] = useState(ALL);
  const filters = useMemo(() => [ALL, ...new Set(caseStudies.flatMap(study => study.services))], []);
  const visible = filter === ALL ? caseStudies : caseStudies.filter(study => study.services.includes(filter));

  return <div className="gw-page">
    <header className="gv-page-hero">
      <div className="gv-wrap">
        <Reveal y={16}><p className="gv-eyebrow">See it in action</p></Reveal>
        <Reveal y={24} delay={.06}><h1 className="gv-page-hero__title">One brief. <span className="gv-soft">Every channel.</span></h1></Reveal>
        <p className="gv-page-hero__lead">A look at how we plan launches, brand films, online stores, PR and search, and how each piece of work connects back to a single brief.</p>
      </div>
    </header>

    <section className="gv-section gw-index" aria-labelledby="work-list-title">
      <div className="gv-wrap">
        <h2 id="work-list-title" className="gv-sr-only">Projects</h2>
        <div className="gw-filters" role="group" aria-label="Filter projects by service">
          {filters.map(item => <button key={item} type="button" className="gw-filter" aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</button>)}
        </div>
        <p className="gv-sr-only" aria-live="polite">{visible.length} {visible.length === 1 ? "project" : "projects"} shown</p>
        <motion.ul className="gw-index__grid" layout={!reduceMotion}>
          <AnimatePresence initial={false} mode="popLayout">
            {visible.map((study, index) => <motion.li key={study.slug} layout={!reduceMotion}
              initial={reduceMotion ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: .98 }}
              transition={{ duration: .45, ease: [.22, 1, .36, 1] }}>
              <CaseCard study={study} headingLevel={3} eager={index < 2} />
            </motion.li>)}
          </AnimatePresence>
        </motion.ul>
      </div>
    </section>

    <MainFinalCTA id="work-cta-title" heading={<><span>Have a similar brief?</span> <span><em>Let’s talk.</em></span></>}
      description="Tell us what you’re launching or fixing. We’ll tell you how we’d approach it, and what it would take." />
  </div>;
}
