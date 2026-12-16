import { useEffect } from "react";
import { m as motion, useReducedMotion } from "framer-motion";
import { useLocation } from "react-router-dom";

// The first page of a visit is already on screen (prerendered), so it must not fade in again.
// Only route changes after that animate.
let firstPageShown = false;

const PageTransition = ({ children }) => {
  const shouldReduceMotion = useReducedMotion();
  const { pathname } = useLocation();
  useEffect(() => { firstPageShown = true; }, []);

  return (
    <motion.div
      key={pathname}
      initial={!firstPageShown || shouldReduceMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: shouldReduceMotion ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
};

export default PageTransition;
