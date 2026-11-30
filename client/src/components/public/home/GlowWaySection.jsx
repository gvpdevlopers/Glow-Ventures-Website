import { useEffect, useRef } from "react";
import { ArrowDownRight } from "lucide-react";
import "../../../styles/glow-way.css";

const lines = ["Like steroids", "for your", "business."];

export default function GlowWaySection() {
  const sectionRef = useRef(null);

  useEffect(() => {
    const section = sectionRef.current;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let visible = false;
    const paint = () => {
      frame = 0;
      const bounds = section.getBoundingClientRect();
      const travel = Math.max(1, bounds.height - window.innerHeight);
      const progress = Math.min(1, Math.max(0, -bounds.top / travel));
      const staticLayout = preference.matches || window.innerHeight <= 600;
      section.style.setProperty("--gw-progress", staticLayout ? 1 : progress);
      lines.forEach((_, index) => {
        const fill = staticLayout ? 1 : Math.min(1, Math.max(0, (progress - index * .18) / .26));
        section.style.setProperty(`--gw-fill-${index}`, `${fill * 100}%`);
      });
    };
    const schedule = () => {
      if (!frame && visible) frame = requestAnimationFrame(paint);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
    }, { rootMargin: "100px" });
    observer.observe(section);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    preference.addEventListener("change", schedule);
    paint();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      preference.removeEventListener("change", schedule);
    };
  }, []);

  return (
    <section className="gv-glow-way" ref={sectionRef} aria-labelledby="gv-glow-way-title">
      <div className="gv-glow-way-stage">
        <div className="gv-glow-way-inner">
          <p className="gv-glow-way-eyebrow"><span aria-hidden="true" />The Glow Way</p>
          <h2 id="gv-glow-way-title" className="gv-glow-way-title">
            {lines.map((line, index) => (
              <span className="gv-glow-way-line" key={line}>
                <span>{line}</span>
                <span aria-hidden="true" className="gv-glow-way-fill" style={{ clipPath: `inset(0 calc(100% - var(--gw-fill-${index}, 100%)) 0 0)` }}>{line}</span>
                {index < lines.length - 1 ? " " : null}
              </span>
            ))}
          </h2>
          <div className="gv-glow-way-bottom">
            <p>We work on your reach, search visibility, content and website together, so each one lifts the others.</p>
            <a href="#how-it-works">See how we work <ArrowDownRight size={20} aria-hidden="true" /></a>
          </div>
          <div className="gv-glow-way-track" aria-hidden="true"><span /></div>
        </div>
      </div>
    </section>
  );
}
