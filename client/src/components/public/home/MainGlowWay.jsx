import { useRef } from "react";
import { m as motion, useInView, useReducedMotion } from "framer-motion";
import useGlowWayScroll from "./useGlowWayScroll";
import GlowWayTopTransition from "./GlowWayTopTransition";
import "../../../styles/main-glow-way.css";

export default function MainGlowWay() {
  const sectionRef = useRef(null);
  const wordRef = useRef(null);
  const reduced = useReducedMotion();
  const wordVisible = useInView(wordRef, { once: true, amount: .25 });
  useGlowWayScroll(sectionRef);
  return <section ref={sectionRef} className="glow-statement" aria-labelledby="glow-statement-title">
    <GlowWayTopTransition target={sectionRef} />
    <div className="glow-energy" aria-hidden="true">{[0,1,2,3].map(index => <span key={index} style={{ "--ring-index": index }} />)}</div>
    <div className="glow-statement-content">
      <h2 id="glow-statement-title" aria-label="LIKE STEROIDS FOR YOUR BUSINESS.">
        <span className="glow-statement-mask glow-statement-like" aria-hidden="true"><span className="glow-metal-like" data-gw-reveal="like">LIKE</span></span>
        <span className="glow-statement-mask glow-statement-steroids" aria-hidden="true"><span className="glow-steroids-word" ref={wordRef}><span className="glow-metal-group glow-metal-entry"><span className="glow-metal-type glow-metal-outline">STEROIDS</span><motion.span className="glow-metal-fill" initial={reduced ? false : { clipPath: "inset(100% -8% 0% -8%)" }} animate={{ clipPath: reduced || wordVisible ? "inset(-12% -8% -14% -8%)" : "inset(100% -8% 0% -8%)" }} transition={{ duration: reduced ? 0 : 1.1, delay: reduced ? 0 : .12, ease: [.22, 1, .36, 1] }}><span className="glow-metal-type">STEROIDS</span></motion.span></span></span></span>
        <span className="glow-statement-mask glow-statement-business" aria-hidden="true"><em data-gw-reveal="business">FOR YOUR BUSINESS.</em></span>
      </h2>
      <p className="glow-brand-signature" data-gw-reveal="signature">STRATEGY. CREATIVITY. TECHNOLOGY. GROWTH.</p>
    </div>
  </section>;
}
