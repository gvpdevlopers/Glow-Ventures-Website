import { useRef } from "react";
import useGlowWayScroll from "./useGlowWayScroll";
import { motion, useInView, useReducedMotion } from "framer-motion";
import SyringeLetter from "./SyringeLetter";
import SilverParticleWave from "./SilverParticleWave";
import "../../../styles/main-glow-way.css";

const descriptionWords = 'We bring reach, search visibility, content and web development together under one strategy - making every part of your marketing work harder and smarter.'.split(" ");

const sequence = { hidden: {}, visible: { transition: { staggerChildren: .12 } } };
const line = { hidden: { y: "105%", opacity: 0 }, visible: { y: "0%", opacity: 1, transition: { duration: .8, ease: [.22,1,.36,1] } } };
const fade = { hidden: { y: 12, opacity: 0 }, visible: { y: 0, opacity: 1, transition: { duration: .6, ease: [.22,1,.36,1] } } };

export default function MainGlowWay() {
  const reduce = useReducedMotion();
  const sectionRef = useRef(null);
  const descriptionRef = useRef(null);
  useGlowWayScroll(sectionRef, descriptionRef);
  const visible = useInView(sectionRef, { amount: 0 });
  return <section ref={sectionRef} className="glow-statement" data-ambient={visible && !reduce ? "running" : "paused"} aria-labelledby="glow-statement-title">
    <div className="glow-energy" aria-hidden="true">{[0,1,2,3].map(index => <span key={index} style={{ "--ring-index": index }} />)}</div>
    <SilverParticleWave />
    <motion.div className="glow-statement-content" variants={sequence} initial={reduce ? false : "hidden"}
      whileInView="visible" viewport={{ once: true, amount: .2 }}>
      <motion.p className="glow-statement-eyebrow" variants={reduce ? undefined : fade}>THE GLOW WAY</motion.p>
      <h2 id="glow-statement-title" aria-label="LIKE STEROIDS FOR YOUR BUSINESS.">
        <span className="glow-statement-mask glow-statement-like" aria-hidden="true"><motion.span variants={reduce ? undefined : line}>LIKE</motion.span></span>
        <span className="glow-statement-mask glow-statement-steroids" aria-hidden="true"><motion.span variants={reduce ? undefined : line} className="glow-steroids-word"><span className="glow-metal-type">STERO</span><SyringeLetter /><span className="glow-metal-type">DS</span></motion.span></span>
        <span className="glow-statement-mask glow-statement-business" aria-hidden="true"><motion.em variants={reduce ? undefined : line}>FOR YOUR BUSINESS.</motion.em></span>
      </h2>
      <motion.p ref={descriptionRef} className="glow-statement-description" variants={reduce ? undefined : fade} style={{ "--word-count": descriptionWords.length }}>{descriptionWords.map((word, index) => <span key={index}><span className="glow-statement-word" style={{ "--word-index": index }}>{word}</span>{index < descriptionWords.length - 1 ? " " : ""}</span>)}</motion.p>
    </motion.div>
  </section>;
}
