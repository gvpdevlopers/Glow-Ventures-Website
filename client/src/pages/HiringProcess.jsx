import { useEffect, useRef, useState } from "react";
import { m as motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import { CircleAlert, RotateCw } from "lucide-react";
import BrandIntroHero from "../components/public/BrandIntroHero";
import hiringProcessService from "../services/hiringProcessService";
import "../styles/hiring-process.css";

// The hiring process HR shares with candidates. HR edits it in Glow Hub (HR > Hiring process),
// so the text comes from the API when the page opens; the prerendered page shows the loading state.
// The page is unlisted: kept out of the menus and the sitemap, and marked noindex (config/public-site.js).

const FALLBACK_TITLE = "Hiring & interview process";
const two = (number) => String(number).padStart(2, "0");
const monthYear = (value) => new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(value));

function useActiveStep(count) {
  const [active, setActive] = useState(0);
  useEffect(() => {
    if (!count) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      const steps = [...document.querySelectorAll(".hp-step")];
      if (!steps.length) return;
      const line = Math.min(220, window.innerHeight * .3);
      let current = 0;
      steps.forEach((step, index) => { if (step.getBoundingClientRect().top <= line) current = index; });
      // A short last step may never reach the reading line.
      const last = steps.at(-1).getBoundingClientRect();
      if (last.bottom <= window.innerHeight && last.top < window.innerHeight * .7) current = steps.length - 1;
      setActive(current);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [count]);
  return active;
}

function Steps({ steps, closing }) {
  const list = useRef(null);
  const reduce = useReducedMotion();
  const active = useActiveStep(steps.length);
  const { scrollYProgress } = useScroll({ target: list, offset: ["start 60%", "end 60%"] });
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: .4 });

  const jump = (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = document.getElementById(event.currentTarget.hash.slice(1));
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    history.replaceState(null, "", event.currentTarget.hash);
  };

  return <div className="hp-layout">
    <nav className="hp-index" aria-label="Hiring steps">
      <p className="hp-label">The process</p>
      <ol>
        {steps.map((step, index) => <li key={index}>
          <a href={`#step-${index + 1}`} onClick={jump} aria-current={active === index ? "step" : undefined}>
            <span>{two(index + 1)}</span>{step.title}
          </a>
        </li>)}
      </ol>
    </nav>

    <div className="hp-main">
    <div className="hp-track">
      <div className="hp-rail" aria-hidden="true"><motion.span style={{ scaleY: reduce ? 1 : progress }} /></div>
      <ol className="hp-steps" ref={list}>
        {steps.map((step, index) => <li key={index} id={`step-${index + 1}`} className={`hp-step${index <= active ? " is-passed" : ""}`}>
          <p className="hp-step__number" aria-hidden="true">Step {two(index + 1)}</p>
          <h2 id={`step-${index + 1}-title`}><span className="gv-sr-only">Step {index + 1}: </span>{step.title}</h2>
          {step.intro && <p className="hp-step__intro">{step.intro}</p>}
          {step.points.length > 0 && <ul className="hp-points">
            {step.points.map((point, pointIndex) => <li key={pointIndex}>
              {point.label && <h3>{point.label}</h3>}
              <p>{point.text}</p>
            </li>)}
          </ul>}
          {step.note && <div className="hp-note" role="note">
            <CircleAlert aria-hidden="true" />
            <div>
              {step.note.label && <p className="hp-note__label">{step.note.label}</p>}
              <p className="hp-note__text">{step.note.text}</p>
            </div>
          </div>}
        </li>)}
      </ol>
    </div>
    {closing && <div className="hp-closing"><p>{closing}</p></div>}
    </div>
  </div>;
}

function Loading() {
  return <div className="hp-layout" role="status" aria-label="Loading the hiring process">
    <div className="hp-index" aria-hidden="true"><span className="hp-skeleton" style={{ width: "40%" }} />{[72, 88, 64, 80, 92, 70].map((width, index) => <span key={index} className="hp-skeleton" style={{ width: `${width}%` }} />)}</div>
    <div className="hp-track hp-track--loading" aria-hidden="true">
      {[0, 1, 2].map((block) => <div key={block} className="hp-step-skeleton">
        <span className="hp-skeleton" style={{ width: "18%" }} />
        <span className="hp-skeleton hp-skeleton--title" style={{ width: `${62 - block * 8}%` }} />
        <span className="hp-skeleton" style={{ width: "92%" }} />
        <span className="hp-skeleton" style={{ width: "84%" }} />
      </div>)}
    </div>
  </div>;
}

export default function HiringProcess() {
  const [state, setState] = useState({ status: "loading", page: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    hiringProcessService.getHiringProcess()
      .then((page) => { if (current) setState({ status: "ready", page }); })
      .catch(() => { if (current) setState({ status: "error", page: null }); });
    return () => { current = false; };
  }, [attempt]);

  const retry = () => { setState({ status: "loading", page: null }); setAttempt((value) => value + 1); };
  const { page } = state;
  const detail = page ? [`${page.steps.length} ${page.steps.length === 1 ? "step" : "steps"}`, page.updatedAt ? `Updated ${monthYear(page.updatedAt)}` : ""].filter(Boolean).join(" · ") : undefined;

  return <>
    <BrandIntroHero id="hiring-page-title" className="hiring-hero" eyebrow="Glow Ventures / Careers"
      title={page?.title || FALLBACK_TITLE} highlight="Step by step."
      description={page?.intro || undefined} detail={detail}>
      {state.status === "loading" && <div className="hp-hero-skeleton" aria-hidden="true"><span className="hp-skeleton" /><span className="hp-skeleton" /><span className="hp-skeleton" style={{ width: "62%" }} /></div>}
    </BrandIntroHero>

    <section className="hp-body" aria-label="Hiring steps" aria-busy={state.status === "loading" || undefined}>
      {state.status === "loading" && <Loading />}
      {state.status === "error" && <div className="hp-error" role="alert">
        <p className="hp-error__title">We couldn’t load the hiring process.</p>
        <p>Check your connection and try again.</p>
        <button type="button" className="hp-error__retry" onClick={retry}><RotateCw size={16} aria-hidden="true" />Try again</button>
      </div>}
      {page && <Steps steps={page.steps} closing={page.closing} />}
    </section>
  </>;
}
