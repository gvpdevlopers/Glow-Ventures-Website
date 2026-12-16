import { useRef } from "react";
import { m as motion, useReducedMotion, useScroll, useTransform } from "framer-motion";

const capabilities = [
  ["Brand strategy", "Performance ads", "Social media", "PR & media outreach", "Influencer marketing", "Branding & identity", "Copywriting"],
  ["Video production", "Reels & short-form", "Motion graphics", "SEO", "Local search", "Websites", "Shopify stores", "Landing pages"],
];

function Row({ items, x, outline }) {
  const doubled = [...items, ...items];
  return <motion.div className={`gx-ticker__row${outline ? " gx-ticker__row--outline" : ""}`} style={{ x }}>
    {doubled.map((item, index) => <span key={`${item}-${index}`} className="gx-ticker__item">{item}<i aria-hidden="true" /></span>)}
  </motion.div>;
}

/** Two rows of capabilities that slide in opposite directions as the page scrolls. */
export default function CapabilityTicker({ label = "What we can help with" }) {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const left = useTransform(scrollYProgress, [0, 1], ["2%", "-34%"]);
  const right = useTransform(scrollYProgress, [0, 1], ["-34%", "2%"]);
  return <div ref={ref} className="gx-ticker">
    <ul className="gv-sr-only" aria-label={label}>{capabilities.flat().map(item => <li key={item}>{item}</li>)}</ul>
    <div aria-hidden="true">
      <Row items={capabilities[0]} x={reduced ? 0 : left} />
      <Row items={capabilities[1]} x={reduced ? 0 : right} outline />
    </div>
  </div>;
}
