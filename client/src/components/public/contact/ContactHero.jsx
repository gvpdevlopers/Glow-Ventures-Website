import InfinityLogo from "../home/InfinityLogo";
import { m as motion, useReducedMotion } from "framer-motion";
import { ButtonWithIcon } from "../../ui/button-witn-icon";

export default function ContactHero() {
  const reduced = useReducedMotion();
  return <section className="gvc-hero" aria-labelledby="gvc-title"><div className="gvc-watermark" aria-hidden="true"><InfinityLogo /></div><motion.div className="gvc-hero-content" initial={reduced ? false : { opacity:0, y:14 }} animate={{ opacity:1, y:0 }} transition={{ duration:reduced ? 0 : .65 }}>
    <p className="gvc-eyebrow">Contact Glow Ventures</p>
    <h1 id="gvc-title">Let's start a<br /><em>conversation.</em></h1>
    <p className="gvc-hero-copy">A new campaign, a fresh direction or a question about where to begin. Tell us what you have in mind.</p>
    <div className="gvc-hero-actions"><ButtonWithIcon asChild><a href="#contact-form">Send an enquiry</a></ButtonWithIcon><ButtonWithIcon asChild className="gv-icon-button--secondary gvc-call"><a href="tel:+919499555444">Call +91 94995 55444</a></ButtonWithIcon></div>
  </motion.div></section>;
}
