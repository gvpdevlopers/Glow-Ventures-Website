import { useRef } from "react";
import { m as motion, useReducedMotion, useScroll, useTransform } from "framer-motion";

/**
 * Editorial hero shared by inner pages (About, Services, Contact, service and legal pages).
 * Only the headline animates in (in CSS); the description renders immediately because it is often the LCP element.
 * On scroll the headline drifts up and softens, matching the home hero.
 * `className` is kept as a `data-hero` hook so pages can tune spacing without inheriting legacy hero CSS.
 */
export default function BrandIntroHero({ id, className = "", eyebrow, title, highlight, description, detail, actions, children }) {
  const reduced = useReducedMotion();
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, -48]);
  const opacity = useTransform(scrollYProgress, [0, 1], [1, .25]);
  // CSS entrance (.gx-enter) so the prerendered headline animates from first paint, before JavaScript.
  const delay = seconds => ({ "--gx-delay": `${seconds}s` });
  return <section ref={ref} className="gv-page-hero gv-intro" data-hero={className.split(" ")[0] || undefined} aria-labelledby={id}>
    <div className="gv-wrap gv-intro__grid">
      <motion.div className="gv-intro__main" style={reduced ? undefined : { y, opacity }}>
        <p className="gv-eyebrow gx-enter">{eyebrow}</p>
        <h1 id={id} className="gv-page-hero__title">
          <span className="gv-intro__line gx-enter" style={delay(0)}>{title}</span>{" "}
          {highlight && <span className="gv-intro__line gv-soft gx-enter" style={delay(.08)}>{highlight}</span>}
        </h1>
      </motion.div>
      {/* The text beside the title follows it in, so the headline is always read first. */}
      <div className="gv-intro__aside gx-enter" style={{ "--gx-delay": ".18s", "--gx-rise": "10px" }}>
        {description && <p className="gv-page-hero__lead">{description}</p>}
        {detail && <p className="gv-intro__detail">{detail}</p>}
        {actions && <div className="gv-intro__actions">{actions}</div>}
        {children}
      </div>
    </div>
  </section>;
}
