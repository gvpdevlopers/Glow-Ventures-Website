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
      <motion.div className="gao-chapter" {...reveal(0)}><p>Why we started</p><span>A shared brief. A different approach.</span></motion.div>
      <div className="gao-story">
        <motion.div className="gao-origin" {...reveal(.04)} aria-hidden="true">
          <span className="gao-year-label">The starting point</span>
          <div className="gao-year" ref={yearRef}><span className="gao-year-outline">2017</span><motion.span className="gao-year-fill" initial={reduced ? false : { clipPath: "inset(100% 0 0 0)" }} animate={{ clipPath: reduced || yearVisible ? "inset(0% 0 0 0)" : "inset(100% 0 0 0)" }} transition={{ duration: reduced ? 0 : 1.1, delay: reduced ? 0 : .12, ease: [.22, 1, .36, 1] }}>2017</motion.span></div>
          <p>One idea at the centre.<br /><strong>Bring the work together.</strong></p>
          <div className="gao-brief-mark"><span>GLOW VENTURES</span><span>EST. 2017</span></div>
        </motion.div>
        <div className="gao-copy">
          <motion.h2 id="gab-founder-title" {...reveal(.08)}>One brief.<br /><em>A better way to work.</em></motion.h2>
          <motion.p className="gao-lead" {...reveal(.14)}>A brand can have great ads, useful content and a well-built website — and still feel disconnected.</motion.p>
          <motion.div className="gao-body" {...reveal(.2)}><p>Since 2017, Glow Ventures has brought digital disciplines together around a shared brief: understand the business, agree on the priorities and give every part of the work a clear role.</p><p>Creative carries the strategy. Marketing connects with the message. Technology supports the experience. Each discipline brings its expertise, with the same business goals in view.</p></motion.div>
          <motion.p className="gao-statement" {...reveal(.25)}>The brief comes first.<br /><em>The right disciplines follow.</em></motion.p>
        </div>
      </div>
      <motion.div className="gao-foundation" {...reveal(0)}><span className="gao-foundation-label">What that means today</span><ul><li>Shared priorities</li><li>Connected thinking</li><li>Clear ownership</li></ul></motion.div>
    </div>
  </section>;
}
