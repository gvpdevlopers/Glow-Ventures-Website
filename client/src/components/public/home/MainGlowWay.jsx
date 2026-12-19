import { useEffect, useRef } from "react";
import "../../../styles/main-glow-way.css";

/**
 * The brand line. It plays one short entrance the first time it comes into view
 * (STEROIDS wipes in, the lines around it rise), and STEROIDS catches a light sweep on hover.
 */
export default function MainGlowWay() {
  const ref = useRef(null);
  useEffect(() => {
    const section = ref.current;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return undefined;
    // Hide only once JS can reveal it again, so the prerendered page never shows an empty block.
    if (section.getBoundingClientRect().top > innerHeight) section.dataset.anim = "ready";
    else return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      section.dataset.anim = "shown";
      observer.disconnect();
    }, { threshold: .3 });
    observer.observe(section);
    return () => observer.disconnect();
  }, []);
  return <section ref={ref} className="glow-statement" aria-labelledby="glow-statement-title">
    <div className="glow-top-curve" aria-hidden="true"><div className="glow-top-surface" /></div>
    <div className="glow-statement-content">
      <h2 id="glow-statement-title">
        <span className="gv-sr-only">Like steroids for your business.</span>
        <span className="glow-statement-like" aria-hidden="true">LIKE</span>
        <span className="glow-statement-steroids" aria-hidden="true"><span className="glow-metal-type">STEROIDS</span></span>
        <span className="glow-statement-business" aria-hidden="true"><em>FOR YOUR BUSINESS.</em></span>
      </h2>
      <p className="glow-brand-signature gh-glow-line">Strategy, creativity and technology, so growth stops being guesswork.</p>
    </div>
  </section>;
}
