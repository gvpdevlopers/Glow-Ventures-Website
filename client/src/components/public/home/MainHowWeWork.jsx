import { HOME_MOTION } from "./homeMotion";
import { useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import Reveal from "../Reveal";
import useScrollStory from "./useProcessStory";
import { ArrowLeft, ArrowRight } from "lucide-react";
import "../../../styles/main-how-we-work.css";

const steps = [
  { title: "Discover.", description: "We start with your numbers, audience and goals. Not with a service menu." },
  { title: "Strategize.", description: "One plan, ranked by impact. You see what we'll do first, and why." },
  { title: "Execute.", description: "Ads, content, search and site come from the same team, on the same brief." },
  { title: "Improve.", description: "We read the results and adjust what isn't working." },
];

export default function MainHowWeWork() {
  const ref = useRef(null);
  const [announcement, setAnnouncement] = useState("");
  const reduce = useReducedMotion();
  // A width-based native sequence, independent of browser viewport height.
  const { active, enhanced, select } = useScrollStory(ref);
  const goTo = index => {
    select(index);
    setAnnouncement(`Step ${index + 1}: ${steps[index].title} ${steps[index].description}`);
  };
  return <section ref={ref} className="main-how-we-work" id="how-it-works" data-enhanced={enhanced} data-active-step={active} aria-labelledby="main-how-we-work-title">
    <div className="process-story-stage">
      <div className="process-story-layout">
        <header className="process-story-header">
          <Reveal duration={HOME_MOTION.reveal} y={10}><p className="process-story-eyebrow">HOW WE WORK</p></Reveal>
          <Reveal duration={HOME_MOTION.reveal} y={12} delay={.05}><h2 id="main-how-we-work-title">A plan first.<br/><em>Then the work.</em></h2></Reveal>
          {enhanced && <div className="process-story-controls">
            <span className="process-story-counter" aria-hidden="true">0{active + 1}<span> / 04</span></span>
            <button type="button" aria-label="Previous process step" disabled={active === 0} onClick={() => goTo(active - 1)}><ArrowLeft size={20} aria-hidden="true"/></button>
            <button type="button" aria-label="Next process step" disabled={active === 3} onClick={() => goTo(active + 1)}><ArrowRight size={20} aria-hidden="true"/></button>
          </div>}
        </header>
        <span className="process-sr-only" role="status">{announcement}</span>
        <ol className="process-story-chapters">
          {steps.map((step, index) => {
            const visible = !enhanced || active === index;
            return <motion.li className="process-story-chapter" id={`process-chapter-${index + 1}`} key={step.title} data-active={visible} inert={!visible} aria-hidden={!visible}
              initial={enhanced || reduce ? false : { opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .25 }} transition={{ duration: reduce ? 0 : HOME_MOTION.reveal }}>
              <div className="process-chapter-content">
                <span className="process-chapter-number" aria-hidden="true">0{index + 1}</span>
                <div className="process-chapter-copy"><h3><span className="process-sr-only">Step {index + 1}: </span>{step.title}</h3><p>{step.description}</p></div>
              </div>
            </motion.li>;
          })}
        </ol>
        {enhanced && <nav className="process-story-rail" aria-label="Choose a step in our process">
          {steps.map((step, index) => <button type="button" key={step.title} aria-pressed={active === index} aria-controls={`process-chapter-${index + 1}`} data-complete={index < active} onClick={() => goTo(index)}><span className="process-rail-line" aria-hidden="true"/><span className="process-rail-label"><span>0{index + 1}</span>{step.title}</span></button>)}
        </nav>}
      </div>
    </div>
  </section>;
}
