import { useRef } from "react";
import useGlowWayScroll from "./useGlowWayScroll";
import GlowWayTopTransition from "./GlowWayTopTransition";
import "../../../styles/main-glow-way.css";

export default function MainGlowWay() {
  const sectionRef = useRef(null);
  useGlowWayScroll(sectionRef);
  return <section ref={sectionRef} className="glow-statement" aria-labelledby="glow-statement-title">
    <GlowWayTopTransition target={sectionRef} />
    <div className="glow-energy" aria-hidden="true">{[0,1,2,3].map(index => <span key={index} style={{ "--ring-index": index }} />)}</div>
    <div className="glow-statement-content">
      <h2 id="glow-statement-title" aria-label="LIKE STEROIDS FOR YOUR BUSINESS.">
        <span className="glow-statement-mask glow-statement-like" aria-hidden="true"><span className="glow-metal-like" data-gw-reveal="like">LIKE</span></span>
        <span className="glow-statement-mask glow-statement-steroids" aria-hidden="true"><span className="glow-steroids-word"><span className="glow-metal-group" data-gw-reveal="stero"><span className="glow-metal-type">STEROIDS</span></span></span></span>
        <span className="glow-statement-mask glow-statement-business" aria-hidden="true"><em data-gw-reveal="business">FOR YOUR BUSINESS.</em></span>
      </h2>
      <p className="glow-brand-signature" data-gw-reveal="signature">STRATEGY. CREATIVITY. TECHNOLOGY. GROWTH.</p>
    </div>
  </section>;
}
