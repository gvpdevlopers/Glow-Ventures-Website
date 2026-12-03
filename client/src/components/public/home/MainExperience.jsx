import { HOME_MOTION } from "./homeMotion";
import { useEffect, useRef } from "react";
import Reveal from "../Reveal";
import "../../../styles/main-experience.css";

const metrics = [
  { value: 4, prefix: "$", suffix: "M+", label: "Client revenue", final: "$4M+" },
  { value: 1.5, suffix: "B+", decimal: true, label: "Audience reached", final: "1.5B+" },
  { value: 1500, suffix: "+", label: "Clients served", final: "1,500+" },
  { value: 8500, suffix: "+", label: "Successful campaigns", final: "8,500+" },
];

export default function MainExperience() {
  const ref = useRef(null);
  useEffect(() => {
    const section = ref.current;
    const values = [...section.querySelectorAll("[data-experience-value]")];
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, elapsed = 0, last = 0, visible = false, done = false;
    const finish = () => {
      cancelAnimationFrame(frame); frame = 0; done = true;
      values.forEach((node, index) => { node.textContent = metrics[index].final; });
    };
    const paint = progress => {
      const eased = 1 - (1 - progress) ** 3;
      values.forEach((node, index) => {
        const metric = metrics[index], value = metric.value * eased;
        node.textContent = `${metric.prefix || ""}${metric.decimal ? value.toFixed(1) : Math.round(value).toLocaleString("en-US")}${metric.suffix}`;
      });
    };
    const tick = time => {
      frame = 0;
      if (reduce.matches) { finish(); return; }
      if (!visible || document.hidden || done) return;
      if (last) elapsed += Math.min(time - last, 64);
      last = time;
      const progress = Math.min(1, elapsed / 1300);
      paint(progress);
      if (progress < 1) frame = requestAnimationFrame(tick);
      else finish();
    };
    const sync = () => {
      cancelAnimationFrame(frame); frame = 0; last = 0;
      if (reduce.matches) finish();
      else if (visible && !document.hidden && !done) frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }, { threshold: .35 });
    if (reduce.matches) finish();
    else paint(0);
    observer.observe(section.querySelector(".experience-metrics"));
    reduce.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); reduce.removeEventListener("change", sync); document.removeEventListener("visibilitychange", sync); };
  }, []);

  return <section ref={ref} className="main-experience" aria-labelledby="main-experience-title">
    <div className="experience-layout">
      <header>
        <Reveal duration={HOME_MOTION.reveal} y={10}><p className="experience-eyebrow">SINCE 2017</p></Reveal>
        <Reveal duration={HOME_MOTION.reveal} y={14} delay={.06}><h2 id="main-experience-title">Years of campaigns,<br/><em>content and builds.</em></h2></Reveal>
      </header>
      <dl className="experience-metrics">
        {metrics.map(metric => <div className="experience-metric" key={metric.label}>
          <dt>{metric.label}</dt>
          <dd><span className="experience-sr-only">{metric.final}</span><span data-experience-value aria-hidden="true">{metric.final}</span></dd>
        </div>)}
      </dl>
    </div>
  </section>;
}
