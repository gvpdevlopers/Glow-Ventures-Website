import { m as motion, useReducedMotion } from "framer-motion";
import "../../../styles/about-fit.css";

export default function AboutFit() {
  const reduced = useReducedMotion();
  return <section className="gaf-section gaf-section--brief" aria-labelledby="gab-clients-title">
    <motion.div className="gaf-inner" initial={reduced ? false : { opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .15 }} transition={{ duration: reduced ? 0 : .6 }}>
      <div className="gaf-heading"><div><p className="gaf-eyebrow">Who we work with</p><h2 id="gab-clients-title">For brands at<br /><em>a turning point.</em></h2></div><p>From new ventures to growing businesses and established brands, we work with teams ready to launch, reach new audiences or take a new direction.</p></div>
    </motion.div>
  </section>;
}
