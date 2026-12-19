import { useRef } from "react";
import { m as motion, useReducedMotion, useInView } from "framer-motion";
import "../../../styles/about-origin.css";

export default function AboutOrigin() {
  const reduced = useReducedMotion();
  const yearRef = useRef(null);
  const yearVisible = useInView(yearRef, { once: true, amount: 1, margin: "0px 0px -12% 0px" });
  const reveal = delay => ({
    initial: reduced ? false : { opacity: 0, y: 14 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: .15 },
    transition: { duration: reduced ? 0 : .6, delay: reduced ? 0 : delay, ease: [.22, 1, .36, 1] },
  });
  return <section className="gao-section" aria-labelledby="gab-founder-title">
    <div className="gao-inner">
      <motion.div className="gao-chapter" {...reveal(0)}><p>How it began</p></motion.div>
      <div className="gao-story">
        <motion.div className="gao-origin" {...reveal(.04)} aria-hidden="true">
          <div className="gao-year" ref={yearRef}><span className="gao-year-outline">2017</span><motion.span className="gao-year-fill" initial={reduced ? false : { clipPath: "inset(100% 0 0 0)" }} animate={{ clipPath: reduced || yearVisible ? "inset(0% 0 0 0)" : "inset(100% 0 0 0)" }} transition={{ duration: reduced ? 0 : 1.6, delay: reduced ? 0 : .15, ease: [.65, 0, .35, 1] }}>2017</motion.span></div>
          <p>Founded in Palanpur. Now in Ahmedabad too.<br /><strong>One team for the whole brief.</strong></p>
        </motion.div>
        <div className="gao-copy">
          <motion.h2 id="gab-founder-title" {...reveal(.08)}>Started to fix a simple problem. <em>Marketing that didn’t connect.</em></motion.h2>
          <motion.div className="gao-body" {...reveal(.14)}><p>Karan Chelani started Glow Ventures in 2017 after watching businesses pay several suppliers for ads, content and websites that never quite added up. The idea was simple: understand the business first, plan every channel from one brief, and stay involved as the work develops.</p><p>That is still how we work today, from Ahmedabad and Palanpur, for local businesses, national brands and clients worldwide.</p></motion.div>
          <motion.div className="gao-founder" {...reveal(.2)}><span className="gao-founder__mark" aria-hidden="true">KC</span><span><strong>Karan Chelani</strong><span>Founder, Glow Ventures</span></span></motion.div>
        </div>
      </div>
    </div>
  </section>;
}
