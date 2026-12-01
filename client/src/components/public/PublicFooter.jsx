import AccountLink from "./AccountLink";
import { useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowUp, ArrowUpRight } from "lucide-react";
import "../../styles/public-footer.css";

const navigation = [
  { title: "Explore", links: [["Home", "/"], ["Services", "/services"], ["About", "/about"], ["Contact", "/contact"]] },
  { title: "Client platform", links: [["Login", "/login"], ["Explore services", "/services"]] },
  { title: "Legal", links: [["Privacy policy", "/privacy-policy"], ["Terms & conditions", "/terms-conditions"], ["Refund & cancellation", "/refund-cancellation"]] },
];

export default function PublicFooter() {
  const footerRef = useRef(null);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    const footer = footerRef.current;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      footer.dataset.entered = "true";
      observer.disconnect();
    }, { threshold: .08 });
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  const backToTop = () => {
    window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };

  return (
    <footer className="gv-footer" ref={footerRef}>
      <div className="gv-footer-inner">
        <div className="gv-footer-intro">
          <div className="gv-footer-brand">
            <Link to="/" className="gv-footer-logo" aria-label="Glow Ventures home"><img src="/Logo.png" alt="Glow Ventures" width="180" height="48" loading="lazy" /></Link>
            <p>Marketing & PR, SEO, content and development.<br />One team. One shared direction.</p>
          </div>
          <div className="gv-footer-email-block"><span className="gv-footer-label">Good work starts with a conversation</span><a className="gv-footer-email" href="mailto:team@glowventures.org">team@glowventures.org<ArrowUpRight strokeWidth={1.25} aria-hidden="true" /></a></div>
        </div>

        <div className="gv-footer-navigation">
          {navigation.map(({ title, links }) => <nav key={title} aria-label={`Footer ${title}`}><h2 className="gv-footer-label">{title}</h2><ul>{links.map(([label, to]) => <li key={label}><AccountLink to={to}>{label}<ArrowUpRight size={13} aria-hidden="true" /></AccountLink></li>)}</ul></nav>)}
          <div className="gv-footer-contact"><h2 className="gv-footer-label">Get in touch</h2><a className="gv-footer-phone" href="tel:+917045215444">+91 70452 15444<ArrowUpRight size={14} aria-hidden="true" /></a><AccountLink className="gv-footer-platform" to="/login">Access client platform<ArrowUpRight size={15} aria-hidden="true" /></AccountLink><button className="gv-footer-top" type="button" onClick={backToTop}>Back to top<ArrowUp size={16} aria-hidden="true" /></button></div>
        </div>

        <div className="gv-footer-preview">
          <label className="gv-footer-preview-control">
            <span>Homepage Preview</span>
            <select
              value={pathname === "/home-3" ? "home-3" : pathname === "/home-2" ? "home-2" : "home-1"}
              onChange={(event) => navigate(event.target.value === "home-1" ? "/" : `/${event.target.value}`)}
              aria-label="Homepage preview"
            >
              <option value="home-1">Main Home</option>
              <option value="home-2">Home 2</option>
              <option value="home-3">Home 3</option>
            </select>
          </label>
        </div>

        <div className="gv-footer-signature" aria-hidden="true"><span>GLOW VENTURES<span className="gv-footer-period">.</span></span></div>
        <div className="gv-footer-bottom"><p>© {new Date().getFullYear()} Glow Ventures. All rights reserved.</p><p>Strategy<span aria-hidden="true">·</span>Progress<span aria-hidden="true">·</span>Growth</p></div>
      </div>
    </footer>
  );
}
