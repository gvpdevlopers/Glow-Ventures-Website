import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, useMotionValue, useSpring } from "framer-motion";
import { useLocation } from "react-router-dom";

export default function PublicHeadingCursor() {
  const { pathname } = useLocation();
  const surface = useRef(null);
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const x = useSpring(pointerX, { stiffness: 380, damping: 34, mass: .4 });
  const y = useSpring(pointerY, { stiffness: 380, damping: 34, mass: .4 });

  useEffect(() => {
    const hover = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let current = null;
    const clear = () => {
      current?.classList.remove("heading-cursor-enabled");
      current = null;
      if (surface.current) surface.current.style.opacity = "0";
    };
    const move = event => {
      if (!hover.matches || reduced.matches || event.pointerType !== "mouse") return clear();
      const heading = event.target instanceof Element
        ? event.target.closest("#site-main h1, #site-main h2") : null;
      if (!heading || heading.closest("form, a, button, summary, [data-heading-cursor='off']")) return clear();
      pointerX.set(event.clientX);
      pointerY.set(event.clientY);
      if (heading === current) return;
      clear();
      current = heading;
      current.classList.add("heading-cursor-enabled");
      if (surface.current) {
        surface.current.style.width = surface.current.style.height = heading.tagName === "H1" ? "52px" : "40px";
        surface.current.style.opacity = "1";
      }
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", clear);
    window.addEventListener("scroll", clear, { passive: true });
    window.addEventListener("blur", clear);
    hover.addEventListener("change", clear);
    reduced.addEventListener("change", clear);
    return () => {
      clear();
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", clear);
      window.removeEventListener("scroll", clear);
      window.removeEventListener("blur", clear);
      hover.removeEventListener("change", clear);
      reduced.removeEventListener("change", clear);
    };
  }, [pathname, pointerX, pointerY]);

  return createPortal(
    <motion.span ref={surface} aria-hidden="true" className="heading-cursor" style={{ x, y, opacity: 0 }}>
      <span className="heading-cursor__surface" />
    </motion.span>, document.body,
  );
}
