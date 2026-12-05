import { Fragment, useRef } from "react";
import useGlowWayScroll from "./useGlowWayScroll";
import SyringeLetter from "./SyringeLetter";
import GlowWayTopTransition from "./GlowWayTopTransition";
import SilverParticleWave from "./SilverParticleWave";
import "../../../styles/main-glow-way.css";

export default function MainGlowWay() {
  const sectionRef = useRef(null);
  useGlowWayScroll(sectionRef);
  return <section ref={sectionRef} className="glow-statement" aria-labelledby="glow-statement-title">
    <GlowWayTopTransition target={sectionRef} />
    <div className="glow-energy" aria-hidden="true">{[0,1,2,3].map(index => <span key={index} style={{ "--ring-index": index }} />)}</div>
    <SilverParticleWave />
    <div className="glow-statement-content">
      <h2 id="glow-statement-title" aria-label="LIKE STEROIDS FOR YOUR BUSINESS.">
        <span className="glow-statement-mask glow-statement-like" aria-hidden="true"><span className="glow-metal-like" data-gw-reveal="like">LIKE</span></span>
        <span className="glow-statement-mask glow-statement-steroids" aria-hidden="true"><span className="glow-steroids-word"><span className="glow-metal-group" data-gw-reveal="stero"><span className="glow-metal-type">STERO</span></span><span className="glow-syringe-slot" data-gw-reveal="syringe"><SyringeLetter /></span><span className="glow-metal-group" data-gw-reveal="ds"><span className="glow-metal-type">DS</span></span></span></span>
        <span className="glow-statement-mask glow-statement-business" aria-hidden="true"><em>{["FOR", "YOUR", "BUSINESS."].map((word, index) => <Fragment key={word}><span className="glow-business-word" data-gw-reveal={`business-${index}`}>{word}</span>{index < 2 ? " " : null}</Fragment>)}</em></span>
      </h2>
    </div>
  </section>;
}
