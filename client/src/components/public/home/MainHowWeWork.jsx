import { HOME_MOTION } from "./homeMotion";
import { useRef, useState } from "react";
import Reveal from "./HomeReveal";
import useProcessStory from "./useProcessStory";
import ProcessStepVisual from "./ProcessStepVisual";
import { ArrowLeft, ArrowRight } from "lucide-react";
import "../../../styles/main-how-we-work.css";

const steps = [
  { label: "Discover", title: "First, understand what moves your business.", description: "We look at your business, audience, competition and current challenges to identify where the real opportunities lie." },
  { label: "Strategize", title: "Build a plan with a clear direction.", description: "We connect the right services, channels and priorities into one focused strategy built around your business goals." },
  { label: "Execute", title: "Turn the strategy into real work.", description: "From marketing and PR to SEO, content and development, our team brings every part of the plan to life." },
  { label: "Improve", title: "Keep learning. Keep moving forward.", description: "We track performance, identify opportunities and refine our approach to keep your business moving in the right direction." },
];

export default function MainHowWeWork() {
  const ref = useRef(null);
  const [announcement, setAnnouncement] = useState("");
  const { active, enhanced, select } = useProcessStory(ref);
  const goTo = index => {
    select(index);
    setAnnouncement(`Step ${index + 1}, ${steps[index].label}: ${steps[index].title} ${steps[index].description}`);
  };
  return <section ref={ref} className="main-how-we-work" id="how-it-works" data-enhanced={enhanced} data-active-step={active} aria-labelledby="main-how-we-work-title">
    <div className="process-story-stage">
      <div className="process-story-layout">
        <header className="process-story-header">
          <div className="process-story-heading">
            <Reveal duration={HOME_MOTION.reveal} y={10}><p className="process-story-eyebrow">HOW WE WORK</p></Reveal>
            <Reveal duration={HOME_MOTION.reveal} y={12} delay={.05}><h2 id="main-how-we-work-title">A plan first.<br/><em>Then the work.</em></h2></Reveal>
          </div>
          {enhanced && <Reveal className="process-story-controls" delay={.12} y={8}>
            <span className="process-story-counter" aria-hidden="true">0{active + 1}<span> / 04</span></span>
            <button type="button" aria-label="Previous process step" disabled={active === 0} onClick={() => goTo(active - 1)}><ArrowLeft size={20} aria-hidden="true"/></button>
            <button type="button" aria-label="Next process step" disabled={active === 3} onClick={() => goTo(active + 1)}><ArrowRight size={20} aria-hidden="true"/></button>
          </Reveal>}
        </header>
        <span className="process-sr-only" role="status" aria-live="polite" aria-atomic="true">{announcement}</span>
        <ol className="process-story-chapters">
          {steps.map((step, index) => {
            const visible = !enhanced || active === index;
            return <Reveal as="li" disabled={enhanced} y={12} amount={.12} className="process-story-chapter" id={`process-chapter-${index + 1}`} key={step.label} data-active={visible} inert={!visible} aria-hidden={!visible}>
              <div className="process-chapter-content">
                <span className="process-chapter-number" aria-hidden="true">0{index + 1}</span>
                <div className="process-chapter-copy">
                  <span className="process-chapter-label" aria-hidden="true">{step.label}</span>
                  <h3><span className="process-sr-only">Step {index + 1}, {step.label}: </span>{step.title}</h3>
                  <div className="process-chapter-details"><p>{step.description}</p><ProcessStepVisual step={index}/></div>
                </div>
              </div>
            </Reveal>;
          })}
        </ol>
        {enhanced && <Reveal as="nav" className="process-story-rail" y={8} delay={.16} aria-label="Choose a step in our process">
          {steps.map((step, index) => <button type="button" key={step.label} aria-pressed={active === index} aria-current={active === index ? "step" : undefined} aria-controls={`process-chapter-${index + 1}`} style={{ "--process-step": index }} onClick={() => goTo(index)}><span className="process-rail-line" aria-hidden="true"/><span className="process-rail-label"><span>0{index + 1}</span>{step.label}.</span></button>)}
        </Reveal>}
      </div>
    </div>
  </section>;
}
