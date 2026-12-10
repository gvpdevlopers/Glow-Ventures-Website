import { Link } from "react-router-dom";
import { m as motion, useReducedMotion } from "framer-motion";
import { ButtonWithIcon } from "../../ui/button-witn-icon";
import "../../../styles/about-final-cta.css";

export default function AboutCTA() {
  const reduced = useReducedMotion();
  const reveal = delay => ({
    initial: reduced ? false : { opacity: 0, y: 14 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: .15 },
    transition: { duration: reduced ? 0 : .6, delay: reduced ? 0 : delay, ease: [.22, 1, .36, 1] },
  });
  return <section className="gac-section" aria-labelledby="gab-cta-title">
    <div className="gac-inner">
      <motion.p className="gac-eyebrow" {...reveal(0)}>Your next move</motion.p>
      <div className="gac-grid">
        <motion.h2 id="gab-cta-title" {...reveal(.05)}>Let’s look at<br /><em>your setup.</em></motion.h2>
        <motion.div className="gac-invitation" {...reveal(.14)}>
          <span className="gac-note">Start with a conversation</span>
          <p>Tell us what you’re working towards, what you have in place and where things feel disconnected. We’ll discuss the priorities and a practical next step.</p>
          <ButtonWithIcon asChild><Link to="/contact">Request a free consultation</Link></ButtonWithIcon>
          <span className="gac-call-detail">The first conversation is free.</span>
        </motion.div>
      </div>
      <motion.div className="gac-signoff" {...reveal(.2)}><span>Your goals. Our starting point.</span><p>Strategy <span aria-hidden="true">/</span> Creativity <span aria-hidden="true">/</span> Technology</p></motion.div>
    </div>
  </section>;
}
