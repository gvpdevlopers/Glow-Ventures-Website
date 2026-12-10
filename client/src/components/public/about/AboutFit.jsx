import { Link } from "react-router-dom";
import { m as motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import "../../../styles/about-fit.css";

const startingPoints = [
  { word: "Launch.", context: "New beginnings", title: "Give a new idea a clear introduction.", description: "Start with a shared brief, then bring campaign creative, content and the website together for a consistent launch.", capabilities: ["Strategy", "Creative", "Web"], action: "Discuss your launch" },
  { word: "Be found.", context: "Greater visibility", title: "Help the right people find their way to you.", description: "Connect search, advertising and useful content so people can discover your business and understand what you offer.", capabilities: ["Search", "Advertising", "Content"], action: "Discuss your visibility" },
  { word: "Evolve.", context: "Your next chapter", title: "Bring your next direction into focus.", description: "Align your message, campaigns and digital experience as your business grows or changes direction.", capabilities: ["Strategy", "Marketing", "Technology"], action: "Discuss your next move" },
];

export default function AboutFit() {
  const reduced = useReducedMotion();
  const reveal = delay => ({
    initial: reduced ? false : { opacity: 0, y: 16 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: .12 },
    transition: { duration: reduced ? 0 : .6, delay: reduced ? 0 : delay, ease: [.22, 1, .36, 1] },
  });
  return <section className="gaf-section" aria-labelledby="gab-clients-title">
    <div className="gaf-inner">
      <motion.div className="gaf-heading" {...reveal(0)}><div><p className="gaf-eyebrow">Who we work with</p><h2 id="gab-clients-title">For brands at<br /><em>a turning point.</em></h2></div><p>Launching something new, building visibility or bringing an established brand into focus? We bring the right disciplines around what your business needs next.</p></motion.div>
      <p className="gaf-examples-label">Example starting points</p>
      <div className="gaf-grid">
        {startingPoints.map((point, index) => <motion.article className="gaf-card-slot" key={point.word} {...reveal(index * .06)}><div className="gaf-card">
          <div className="gaf-card-meta"><span aria-hidden="true">0{index + 1}</span><span>{point.context}</span></div>
          <h3>{point.word}</h3>
          <p className="gaf-card-lead">{point.title}</p>
          <p className="gaf-card-description">{point.description}</p>
          <ul className="gaf-capabilities" aria-label="Relevant capabilities">{point.capabilities.map(capability => <li key={capability}>{capability}</li>)}</ul>
          <Link className="gaf-card-link" to="/contact"><span>{point.action}</span><span className="gaf-arrow" aria-hidden="true"><ArrowUpRight size={17} /></span></Link>
        </div></motion.article>)}
      </div>
      <motion.div className="gaf-closing" {...reveal(0)}><span>The starting point is your business goal.</span><p>We shape the scope together.</p></motion.div>
    </div>
  </section>;
}
