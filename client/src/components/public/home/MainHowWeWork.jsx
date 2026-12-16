import { useEffect, useRef, useState } from "react";
import { m as motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import { Compass, Map, Rocket, RefreshCw } from "lucide-react";
import Reveal from "./HomeReveal";

const steps = [
  { label: "Discover", Icon: Compass, title: "Understand what moves your business.", description: "We learn your offer, your customers and your competition, and look at what has and hasn’t worked so far." },
  { label: "Plan", Icon: Map, title: "Build one plan with a clear direction.", description: "One brief that sets the message, the channels, the budget split and how we’ll judge progress." },
  { label: "Make", Icon: Rocket, title: "Turn the plan into real work.", description: "Campaigns, content, PR and websites, made by one team against the same brief." },
  { label: "Improve", Icon: RefreshCw, title: "Review, learn and refine.", description: "Regular reviews of what the results show, and a clear decision on what to do next." },
];

/**
 * A scroll chapter: the heading and a rolling step counter stay pinned while the steps pass.
 * The step crossing the middle of the screen lights up and a line draws down beside them.
 */
export default function MainHowWeWork() {
  const track = useRef(null);
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  const { scrollYProgress } = useScroll({ target: track, offset: ["start 55%", "end 55%"] });
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: .4 });

  useEffect(() => {
    const items = [...track.current.querySelectorAll("[data-step]")];
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) setActive(Number(entry.target.dataset.step));
    }, { rootMargin: "-50% 0px -50% 0px" });
    items.forEach(item => observer.observe(item));
    return () => observer.disconnect();
  }, []);

  return <section className="gv-section gh-chapter" id="how-it-works" aria-labelledby="main-how-we-work-title">
    <div className="gv-wrap gh-chapter__layout">
      <div className="gh-chapter__aside">
        <Reveal y={14}>
          <p className="gv-eyebrow">How does it work?</p>
          <h2 id="main-how-we-work-title" className="gv-h2">A plan first. <span className="gv-soft">Then the work.</span></h2>
        </Reveal>
        <Reveal y={12} delay={.08}><p className="gv-lead">The same four steps for a single campaign or a year-long partnership. You always know what’s next.</p></Reveal>
        <div className="gh-chapter__counter" aria-hidden="true">
          <span className="gh-chapter__digits"><span style={{ "--step": active }}>{steps.map((_, index) => <b key={index}>0{index + 1}</b>)}</span></span>
          <span className="gh-chapter__total">/ 0{steps.length}<em>{steps[active].label}</em></span>
        </div>
      </div>
      <div className="gh-chapter__track" ref={track}>
        <div className="gh-chapter__rail" aria-hidden="true"><motion.span style={{ scaleY: reduce ? 1 : progress }} /></div>
        <ol>
          {steps.map(({ label, Icon, title, description }, index) => <li key={label} data-step={index} className={`gh-chapter__step${index === active ? " is-active" : ""}`}>
            <span className="gh-chapter__icon" aria-hidden="true"><Icon /></span>
            <p className="gh-chapter__label"><span>0{index + 1}</span>{label}</p>
            <h3>{title}</h3>
            <p className="gh-chapter__text">{description}</p>
          </li>)}
        </ol>
      </div>
    </div>
  </section>;
}
