import { m as motion, useReducedMotion } from "framer-motion";
import "../../../styles/about-principles.css";

const principles = [
  { title: "Goals before services.", description: "We start with the business objective, then agree on the work that can support it.", label: "Purpose" },
  { title: "Only what helps.", description: "Recommendations follow your priorities. If a service won’t help, we’ll say so.", label: "Honesty" },
  { title: "One story everywhere.", description: "Your advertising, content and website should sound like the same brand, wherever people find you.", label: "Consistency" },
  { title: "Plain reporting.", description: "Clear scope, useful reporting and a team that explains what the numbers mean.", label: "Clarity" },
  { title: "Always testing.", description: "We review the results, question assumptions and refine what needs to work harder.", label: "Progress" },
];

export default function AboutPrinciples() {
  const reduced = useReducedMotion();
  const reveal = delay => ({
    initial: reduced ? false : { opacity: 0, y: 12 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: .15 },
    transition: { duration: reduced ? 0 : .55, delay: reduced ? 0 : delay, ease: [.22, 1, .36, 1] },
  });
  return <section className="gap-section" aria-labelledby="gab-principles-title">
    <div className="gap-inner">
      <div className="gap-intro-column">
        <motion.div className="gap-intro" {...reveal(0)}>
          <p className="gap-eyebrow">Our working principles</p>
          <h2 id="gab-principles-title">Five rules<br /><em>we work by.</em></h2>
          <p className="gap-description">What you can expect from the way we think, plan and deliver. A practical standard for every brief.</p>
          <div className="gap-note"><span>THE STANDARD</span><p>Clear thinking.<br />Considered work.<br /><strong>Shared responsibility.</strong></p></div>
        </motion.div>
      </div>
      <div className="gap-manifesto">
        <div className="gap-list-heading" aria-hidden="true"><span>THE PRINCIPLE</span><span>WHAT IT MEANS FOR YOU</span></div>
        <ol className="gap-list">
          {principles.map((principle, index) => <motion.li key={principle.title} className="gap-rule" {...reveal(index * .025)}>
            <span className="gap-number" aria-hidden="true">0{index + 1}</span>
            <div className="gap-rule-name"><span>{principle.label}</span><h3>{principle.title}</h3></div>
            <p>{principle.description}</p>
          </motion.li>)}
        </ol>
        <motion.p className="gap-closing" {...reveal(0)}>Five principles. Put into practice, every project.</motion.p>
      </div>
    </div>
  </section>;
}
