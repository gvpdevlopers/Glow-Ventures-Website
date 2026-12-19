import { memo, useEffect, useRef } from "react";

// Owner-supplied figures (150+ and 5+ on 2026-12-17; 1,500+ and 8,500+ also used on the home page).
const numbers = [
  { value: 150, final: "150+", label: "Featured projects" },
  { value: 5, final: "5+", label: "Service areas, one team" },
  { value: 1500, final: "1,500+", label: "Clients served since 2017" },
  { value: 8500, final: "8,500+", label: "Successful campaigns" },
];
const DURATION = 1600, STAGGER = 120;

/**
 * Counts up once, when the row is mostly in view. The prerendered HTML holds the final
 * values (hidden with inline opacity:0, which the no-script style reveals), so there is
 * no flash from "150+" back to "0" when the page starts up. Screen readers get the final value.
 */
function WorkNumbers() {
  const ref = useRef(null);
  useEffect(() => {
    const list = ref.current;
    const nodes = [...list.querySelectorAll("[data-count]")];
    const show = () => nodes.forEach(node => { node.style.opacity = "1"; });
    const finish = () => nodes.forEach((node, i) => { node.textContent = numbers[i].final; });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { finish(); show(); return undefined; }
    nodes.forEach(node => { node.textContent = "0+"; });
    show();
    let frame = 0, start = 0;
    const tick = time => {
      if (!start) start = time;
      let running = false;
      nodes.forEach((node, i) => {
        const progress = Math.min(1, Math.max(0, (time - start - i * STAGGER) / DURATION));
        const eased = 1 - Math.pow(1 - progress, 4);
        node.textContent = progress >= 1 ? numbers[i].final : `${Math.round(numbers[i].value * eased).toLocaleString("en-US")}+`;
        if (progress < 1) running = true;
      });
      frame = running ? requestAnimationFrame(tick) : 0;
    };
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      frame = requestAnimationFrame(tick);
    }, { threshold: .6 });
    observer.observe(list);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, []);

  return <dl ref={ref} className="gw-numbers">
    {numbers.map(item => <div key={item.label}>
      <dt>{item.label}</dt>
      <dd>
        <span className="gv-sr-only">{item.final}</span>
        <span className="gw-count" aria-hidden="true">
          <span className="gw-count__reserve">{item.final}</span>
          <span data-count style={{ opacity: 0 }}>{item.final}</span>
        </span>
      </dd>
    </div>)}
  </dl>;
}

export default memo(WorkNumbers);
