import { useEffect, useRef } from "react";

const metrics = [
  { figure: "$4M+", label: "Client revenue", value: 4, prefix: "$", suffix: "M+", decimals: 1 },
  { figure: "1.5B+", label: "Audience reached", value: 1.5, prefix: "", suffix: "B+", decimals: 1 },
  { figure: "1,500+", label: "Clients served", value: 1500, prefix: "", suffix: "+", decimals: 0 },
  { figure: "8,500+", label: "Successful campaigns", value: 8500, prefix: "", suffix: "+", decimals: 0 },
];
const format = (item, progress) => item.prefix + (item.value * progress).toLocaleString("en-US", { maximumFractionDigits: item.decimals }) + item.suffix;

export default function HomeTwoMetrics() {
  const ref = useRef(null);
  useEffect(() => {
    const root = ref.current;
    const values = [...root.querySelectorAll("[data-metric-value]")];
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, started = false, complete = false;
    const finish = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      complete = true;
      values.forEach((element, index) => { element.textContent = metrics[index].figure; });
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (complete || reduced.matches) return;
      if (!entry.isIntersecting) { if (started) finish(); return; }
      if (started) return;
      started = true;
      const start = performance.now();
      const tick = now => {
        const progress = Math.min((now - start) / 850, 1);
        if (progress >= 1) { finish(); return; }
        const eased = .65 + .35 * (1 - Math.pow(1 - progress, 3));
        values.forEach((element, index) => { element.textContent = format(metrics[index], eased); });
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }, { threshold: .25 });
    const preference = () => { if (reduced.matches) finish(); };
    if (reduced.matches) finish();
    else observer.observe(root);
    reduced.addEventListener("change", preference);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); reduced.removeEventListener("change", preference); };
  }, []);
  return <dl ref={ref} className="gv2-metrics">{metrics.map(({ figure, label }) => <div key={label}><dt>{label}</dt><dd aria-label={figure}><span className="gv2-metric-value" aria-hidden="true"><span className="gv2-metric-reserve">{figure}</span><span data-metric-value>{figure}</span></span></dd></div>)}</dl>;
}
