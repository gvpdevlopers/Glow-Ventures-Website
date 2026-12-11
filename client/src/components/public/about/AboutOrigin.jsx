import { useRef } from "react";
import { m as motion, useReducedMotion, useInView } from "framer-motion";
import "../../../styles/about-origin.css";

export default function AboutOrigin() {
  const reduced = useReducedMotion();
  const yearRef = useRef(null);
  const yearVisible = useInView(yearRef, { once: true, amount: .25 });
  const reveal = delay => ({
    initial: reduced ? false : { opacity: 0, y: 14 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: .15 },
    transition: { duration: reduced ? 0 : .6, delay: reduced ? 0 : delay, ease: [.22, 1, .36, 1] },
  });
  return <section className="gao-section" aria-labelledby="gab-founder-title">
    <div className="gao-inner">
      <motion.div className="gao-chapter" {...reveal(0)}><p>Why we started</p></motion.div>
      <div className="gao-story">
        <motion.div className="gao-origin" {...reveal(.04)} aria-hidden="true">
          <div className="gao-year" ref={yearRef}><span className="gao-year-outline">2017</span><motion.span className="gao-year-fill" initial={reduced ? false : { clipPath: "inset(100% 0 0 0)" }} animate={{ clipPath: reduced || yearVisible ? "inset(0% 0 0 0)" : "inset(100% 0 0 0)" }} transition={{ duration: reduced ? 0 : 1.1, delay: reduced ? 0 : .12, ease: [.22, 1, .36, 1] }}>2017</motion.span></div>
          <p>A clear purpose.<br /><strong>Bring the work together.</strong></p>
        </motion.div>
        <div className="gao-copy">
          <motion.h2 id="gab-founder-title" {...reveal(.08)}>Better thinking.<br /><em>Better work together.</em></motion.h2>
          <motion.div className="gao-body" {...reveal(.14)}><p>Glow Ventures started in 2017 after seeing businesses invest in marketing without a clear connection between their goals and the work being delivered. The aim was simple: understand the business first, recommend what matters and stay involved as the work develops.</p></motion.div>
        </div>
      </div>
    </div>
  </section>;
}
