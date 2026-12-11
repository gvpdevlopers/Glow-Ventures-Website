import { useEffect } from "react";
import ContactHero from "../components/public/contact/ContactHero";
import ContactInfo from "../components/public/contact/ContactInfo";
import ContactForm from "../components/public/contact/ContactForm";
import "../styles/contact-page.css";

export default function Contact() {
  useEffect(() => {
    if (window.location.hash !== "#contact-form") return;
    const frame = requestAnimationFrame(() => document.getElementById("contact-form")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" }));
    return () => cancelAnimationFrame(frame);
  }, []);
  return <div className="gvc-page"><ContactHero /><section className="gvc-contact" aria-label="Get in touch"><div className="gvc-contact-inner"><ContactInfo /><div id="contact-form" className="gvc-form"><ContactForm /></div></div></section></div>;
}
