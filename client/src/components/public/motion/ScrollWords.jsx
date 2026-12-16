import { useRef } from "react";
import { m as motion, useReducedMotion, useScroll, useTransform } from "framer-motion";

function Word({ children, progress, range, strong }) {
  // Unlit words stay at a large-text-legible grey (≥3:1) rather than fading out.
  const color = useTransform(progress, range, ["#8d8d89", "#141414"]);
  return <motion.span className={`gx-word${strong ? " gx-word--strong" : ""}`} style={{ color }}>{children}</motion.span>;
}

/**
 * A statement that "reads itself" as you scroll: each word brightens in turn.
 * Wrap a word in *asterisks* to give it full ink weight once lit.
 */
export default function ScrollWords({ text, className = "", as: Tag = "p" }) {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 82%", "end 48%"] });
  const words = text.split(" ");
  const plain = text.replaceAll("*", "");
  if (reduced) return <Tag className={`gx-words ${className}`}>{plain}</Tag>;
  return <Tag ref={ref} className={`gx-words ${className}`}>
    <span className="gv-sr-only">{plain}</span>
    <span aria-hidden="true">
      {words.map((word, index) => {
        const strong = word.startsWith("*");
        const start = index / words.length;
        return <Word key={`${word}-${index}`} progress={scrollYProgress} range={[start, Math.min(1, start + 2.2 / words.length)]} strong={strong}>{word.replaceAll("*", "")}{" "}</Word>;
      })}
    </span>
  </Tag>;
}
