import { m as motion, useReducedMotion } from "framer-motion";
import "../../../styles/about-principles.css";

const principles = [
  { title: "The right work, for the right reasons.", description: "Every recommendation should serve your business goals. If something won’t move you forward, we’ll tell you before you spend on it." },
  { title: "Clear conversations. No guesswork.", description: "Expect straightforward advice and early conversations about questions, changes or trade-offs." },
  { title: "Progress you can follow.", description: "Know what’s been delivered, what we’ve learned and what comes next." },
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
          <p className="gv-eyebrow gap-eyebrow">How we work</p>
          <h2 id="gab-principles-title">Three principles<br /><em>we work by.</em></h2>
          <p className="gap-description">What you can expect when working with us.</p>
        </motion.div>
      </div>
      <div className="gap-manifesto">
        <ol className="gap-list">
          {principles.map((principle, index) => <motion.li key={principle.title} className="gap-rule" {...reveal(index * .08)}>
            <span className="gap-number" aria-hidden="true">0{index + 1}</span>
            <div className="gap-rule-copy"><div className="gap-rule-name"><h3>{principle.title}</h3></div><p>{principle.description}</p></div>
          </motion.li>)}
        </ol>
      </div>
    </div>
  </section>;
}
