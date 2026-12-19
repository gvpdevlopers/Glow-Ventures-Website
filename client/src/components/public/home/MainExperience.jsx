import { HOME_MOTION } from "./homeMotion";
import Reveal from "./HomeReveal";

const metrics = [
  { value: "$4M+", label: "Client revenue" },
  { value: "1.5B+", label: "Audience reached" },
  { value: "1,500+", label: "Clients served" },
  { value: "8,500+", label: "Successful campaigns" },
];

export default function MainExperience() {
  return <section className="gv-section gv-section--stone gh-stats" aria-labelledby="main-experience-title">
    <div className="gv-wrap">
      <header className="gv-section-head">
        <Reveal y={14}>
          <h2 id="main-experience-title" className="gv-h2">The work adds up. <span className="gv-soft gv-soft--line">Year after year.</span></h2>
        </Reveal>
        <Reveal y={12} delay={.08}><p className="gv-lead">For local businesses, national brands and clients around the world.</p></Reveal>
      </header>
      <dl className="experience-metrics gh-stats__grid">
        {metrics.map((metric, index) => <Reveal className="gh-stat" key={metric.label} delay={index * HOME_MOTION.stagger} y={16} amount={.15}>
          <dt>{metric.label}</dt>
          <dd><span className="gh-stat__value">{metric.value}</span></dd>
        </Reveal>)}
      </dl>
    </div>
  </section>;
}
