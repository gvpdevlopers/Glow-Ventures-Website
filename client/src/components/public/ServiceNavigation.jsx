import { homeCapabilities } from "./home/homeCapabilities";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronDown, FileText, Megaphone, Search, Code2 } from "lucide-react";

const categories = [
  { key: "content", name: "Content", description: "Stories, video and creative that connect.", Icon: FileText },
  { key: "pr", name: "Public Relations", description: "Build visibility, credibility and conversation.", Icon: Megaphone },
  { key: "seo", name: "SEO", description: "Be found by the people looking for you.", Icon: Search },
  { key: "development", name: "Development", description: "Websites built around your next move.", Icon: Code2 },
];

export default function ServiceNavigation({ mobile = false, active = false, homeOne = false, onNavigate }) {
  const items = homeOne ? homeCapabilities.map(area => ({ ...area, Icon: categories.find(item => item.key === area.key).Icon })) : categories;
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);
  const timer = useRef(null);
  const id = mobile ? "gv-services-mobile" : "gv-services-desktop";
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open || mobile) return;
    const outside = (event) => { if (!root.current?.contains(event.target)) setOpen(false); };
    const escape = (event) => {
      if (event.key === "Escape") { setOpen(false); trigger.current?.focus(); }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open, mobile]);
  const close = () => { setOpen(false); onNavigate?.(); };
  return <div ref={root} className={mobile ? "gv-services-mobile" : "gv-services-nav"}
    onPointerEnter={(event) => { if (!mobile && event.pointerType === "mouse") { clearTimeout(timer.current); setOpen(true); } }}
    onPointerLeave={() => { if (!mobile) timer.current = setTimeout(() => { if (!root.current?.contains(document.activeElement)) setOpen(false); }, 160); }}
    onBlur={(event) => { if (!mobile && !event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
    onKeyDown={(event) => {
      if (event.key === "Escape" && open) { event.preventDefault(); event.stopPropagation(); setOpen(false); trigger.current?.focus(); }
      if (!mobile && ["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
        event.preventDefault(); setOpen(true);
        requestAnimationFrame(() => {
          const links = Array.from(root.current.querySelectorAll(".gv-services-panel a"));
          const current = links.indexOf(document.activeElement);
          const next = event.key === "Home" ? 0 : event.key === "End" ? links.length - 1 : event.key === "ArrowUp" ? (current <= 0 ? links.length - 1 : current - 1) : (current + 1) % links.length;
          links[next]?.focus();
        });
      }
    }}>
    <button ref={trigger} type="button" className={mobile ? "gv-mobile-link gv-services-trigger" : "gv-header-link gv-services-trigger"}
      aria-expanded={open} aria-controls={id} aria-current={active ? "page" : undefined}
      onClick={() => { clearTimeout(timer.current); setOpen(!open); }}>
      {mobile && <span className="gv-menu-number" aria-hidden="true">02</span>}
      <span className="gv-nav-label"><span>Services</span><span aria-hidden="true">Services</span></span>
      <ChevronDown size={mobile ? 21 : 14} aria-hidden="true" />
    </button>
    <div id={id} className="gv-services-panel" data-open={open} inert={!open} aria-hidden={!open}>
      <p className="gv-services-eyebrow">{homeOne ? "Featured capabilities. One connected approach." : "Four disciplines. One direction."}</p>
      <div className="gv-services-grid">{items.map(({ key, name, description, Icon, to }) => <Link key={key} to={to || `/services?category=${key}`} onClick={close} className="gv-services-card">
        <span className="gv-services-icon"><Icon size={19} strokeWidth={1.5} aria-hidden="true" /></span>
        <span><strong>{name}</strong><small>{description}</small></span><ArrowRight size={16} aria-hidden="true" />
      </Link>)}</div>
      <Link to="/services" className="gv-services-all" onClick={close}>Explore all services<ArrowRight size={16} aria-hidden="true" /></Link>
    </div>
  </div>;
}
