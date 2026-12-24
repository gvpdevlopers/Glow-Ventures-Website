import { Children, isValidElement, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { legalSectionId } from "./legalSectionId";

const policies = [["/privacy-policy", "Privacy Policy"], ["/terms-conditions", "Terms & Conditions"], ["/refund-cancellation", "Refund & Cancellation"], ["/cookie-policy", "Cookie Policy"]];
export default function LegalLayout({ children }) {
 const { pathname } = useLocation();
 const [activeId, setActiveId] = useState("");
 useEffect(() => {
  const headings = [...document.querySelectorAll(".legal-article .legal-section")];
  let frame = 0;
  const update = () => {
   frame = 0;
   if (!headings.length) return;
   const threshold = Math.min(180, window.innerHeight * .25);
   let active = headings[0];
   for (const section of headings) {
    if (section.getBoundingClientRect().top <= threshold) active = section;
    else break;
   }
   // A short final section may never reach the reading line.
   const last = headings.at(-1);
   if (last.getBoundingClientRect().bottom <= innerHeight && last.getBoundingClientRect().top < innerHeight * .65) active = last;
   setActiveId(previous => previous === active.id ? previous : active.id);
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
  update();
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  return () => {
   cancelAnimationFrame(frame);
   window.removeEventListener("scroll", schedule);
   window.removeEventListener("resize", schedule);
  };
 }, [pathname]);
 const scrollToSection = event => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const target = document.getElementById(event.currentTarget.hash.slice(1));
  if (!target) return;
  event.preventDefault();
  event.stopPropagation();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ block: "start", behavior: reduced ? "instant" : "smooth" });
 };
 const sections = Children.toArray(children).filter(isValidElement);
 const contents = <ol>{sections.map(({ props }) => {
  const id = legalSectionId(props.number, props.title);
  return <li key={props.number}><a onClick={scrollToSection} aria-current={activeId === id ? "location" : undefined} href={`#${id}`}><span>{props.number}</span>{props.title}</a></li>;
 })}</ol>;
 return <div className="legal-body" id="policy-content">
  <div className="legal-document">
   <aside className="legal-index">
    <nav className="legal-index__full" aria-label="Policy contents"><p className="legal-label">On this page</p>{contents}</nav>
    {/* Phones: the contents list folds away so the policy starts near the top. */}
    <details className="legal-index__compact"><summary><span className="legal-label">On this page</span><span className="legal-index__count">{sections.length} sections</span><ChevronDown size={18} aria-hidden="true" /></summary><nav aria-label="Policy contents">{contents}</nav></details>
    <Link className="legal-help" to="/contact">Questions? Get in touch <ArrowUpRight size={16} aria-hidden="true" /></Link>
   </aside>
   <article className="legal-article" aria-labelledby="legal-page-title">{children}</article>
  </div>
  <nav className="legal-related" aria-label="Other policies"><p className="legal-label">Our policies</p><div>{policies.map(([to,label]) => <Link key={to} to={to} aria-current={pathname === to ? "page" : undefined}>{label}<ArrowUpRight size={16} aria-hidden="true" /></Link>)}</div></nav>
 </div>;
}
