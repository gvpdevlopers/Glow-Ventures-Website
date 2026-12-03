import { useEffect, useId } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowUp, ArrowUpRight, Mail, MapPin, Phone } from "lucide-react";
import AccountLink from "./AccountLink";
import { ButtonWithIcon } from "../ui/button-witn-icon";
import { infinityPaths, infinityViewBox } from "../../assets/glow-infinity-paths";
import { footerNavigation, footerSocialLinks } from "./footer-content";
import "../../styles/public-footer.css";

function XIcon() {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 3h4.6L20 21h-4.6L4 3Z" stroke="currentColor" strokeWidth="1.5"/><path d="m20 3-7 8M4 21l7-8" stroke="currentColor" strokeWidth="1.5"/></svg>;
}
function LinkedInIcon() {
  return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5.1" cy="5.1" r="1.9"/><path d="M3.5 8.5h3.2V21H3.5zM9.5 8.5h3.1v1.7c1-1.4 2.1-2 3.8-2 3.1 0 4.1 2 4.1 5V21h-3.2v-6.9c0-1.8-.3-3.1-2.1-3.1-2 0-2.5 1.5-2.5 3.4V21H9.5Z"/></svg>;
}
function InstagramIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.5" cy="6.7" r="1" fill="currentColor" stroke="none"/></svg>;
}
function YouTubeIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.4 6.5c-.3-1-1-1.7-2-2C17.8 4 12 4 12 4s-5.8 0-7.4.5c-1 .3-1.7 1-2 2C2 8.1 2 12 2 12s0 3.9.6 5.5c.3 1 1 1.7 2 2 1.6.5 7.4.5 7.4.5s5.8 0 7.4-.5c1-.3 1.7-1 2-2 .6-1.6.6-5.5.6-5.5s0-3.9-.6-5.5Z" fill="currentColor"/><path d="m10 8 6 4-6 4Z" fill="#fcfcfc"/></svg>;
}
const socials = [["LinkedIn", LinkedInIcon], ["Instagram", InstagramIcon], ["YouTube", YouTubeIcon], ["X", XIcon]];

export default function PublicFooter() {
  const id = useId().replace(/:/g, "");
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (!hash) return;
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        let key;
        try { key = decodeURIComponent(hash.slice(1)); } catch { return; }
        const target = document.getElementById(key) || (pathname === "/privacy-policy" && key === "cookies" ? [...document.querySelectorAll("main h2")].find(heading => heading.textContent.includes("Cookies and Similar Technologies"))?.closest("section") : null);
        target?.scrollIntoView({ block: "start", behavior: "instant" });
      });
    });
    return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); };
  }, [pathname, hash]);
  const backToTop = () => window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });

  return <footer className="gv-footer">
    <svg className="gv-footer-watermark" viewBox={infinityViewBox} aria-hidden="true" focusable="false">
      <defs><linearGradient id={`footer-mark-${id}`} x1="0" y1="0" x2="1" y2=".8"><stop stopColor="#e0e1e3"/><stop offset="1" stopColor="#f2f3f4"/></linearGradient></defs>
      <path d={infinityPaths.join(" ")} fill={`url(#footer-mark-${id})`} fillRule="evenodd"/>
    </svg>
    <div className="gv-footer-inner">
      <div className="gv-footer-main">
        <div className="gv-footer-brand">
          <Link to="/" className="gv-footer-logo" aria-label="Glow Ventures home"><img src="/Logo.png" alt="Glow Ventures" width="200" height="54" loading="lazy"/></Link>
          <p>Marketing &amp; PR, SEO, content and development. One team. One shared direction.</p>
          <div className="gv-footer-socials" role="group" aria-label="Glow Ventures social media">
            {socials.map(([label, Icon]) => footerSocialLinks[label] ? <a key={label} href={footerSocialLinks[label]} target={footerSocialLinks[label] === "#" ? undefined : "_blank"} rel="noopener noreferrer" onClick={footerSocialLinks[label] === "#" ? event => event.preventDefault() : undefined} aria-label={label}><Icon size={19} strokeWidth={1.7}/></a> : <span key={label} className="gv-footer-social-pending" role="link" aria-label={label} aria-disabled="true"><Icon size={19} strokeWidth={1.7}/></span>)}
          </div>
        </div>
        {footerNavigation.map(({ title, links }) => <nav className={`gv-footer-nav gv-footer-nav-${title.toLowerCase()}`} key={title} aria-label={`Footer ${title}`}>
          <h2 className="gv-footer-label">{title}</h2>
          <ul>{links.map(([label, to]) => <li key={label}>{to ? <Link to={to} onClick={to === "#" ? event => event.preventDefault() : undefined}>{label}</Link> : <span aria-disabled="true">{label}</span>}</li>)}</ul>
        </nav>)}
        <div className="gv-footer-contact">
          <h2 className="gv-footer-label">Get in touch</h2>
          <ButtonWithIcon asChild><Link to="/contact">Book a free consultation</Link></ButtonWithIcon>
          <address>
            <a href="mailto:team@glowventures.org"><Mail size={17} aria-hidden="true"/><span>team@glowventures.org</span></a>
            <span className="gv-footer-location"><MapPin size={17} aria-hidden="true"/><span>Palanpur, Gujarat, India</span></span>
            <a href="tel:+917045215444"><Phone size={16} aria-hidden="true"/><span>+91 70452 15444</span></a>
          </address>
        </div>
      </div>
      <div className="gv-footer-utilities">
        <div className="gv-footer-utility-links"><AccountLink to="/login">Client login<ArrowUpRight size={12} aria-hidden="true"/></AccountLink><Link to="/refund-cancellation">Refund &amp; cancellation</Link><button type="button" onClick={backToTop}>Back to top<ArrowUp size={13} aria-hidden="true"/></button></div>
        <label className="gv-footer-preview-control"><span>Homepage preview</span><select value={pathname === "/home-3" ? "home-3" : pathname === "/home-2" ? "home-2" : "home-1"} onChange={event => navigate(event.target.value === "home-1" ? "/" : `/${event.target.value}`)} aria-label="Homepage preview"><option value="home-1">Main Home</option><option value="home-2">Home 2</option><option value="home-3">Home 3</option></select></label>
      </div>
      <div className="gv-footer-bottom"><p>&copy; {new Date().getFullYear()} Glow Ventures. All rights reserved.</p><nav aria-label="Footer legal"><Link to="/privacy-policy">Privacy Policy</Link><Link to="/terms-conditions">Terms &amp; Conditions</Link><Link to="/privacy-policy#cookies">Cookie Policy</Link></nav></div>
    </div>
  </footer>;
}
