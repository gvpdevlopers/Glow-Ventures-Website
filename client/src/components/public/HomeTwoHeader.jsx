import { ButtonWithIcon } from "../ui/button-witn-icon";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronDown, X } from "lucide-react";
import AccountLink from "./AccountLink";
import publicServices from "../../services/publicWebsiteServices";
import "../../styles/home-two-header.css";

export default function HomeTwoHeader() {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [accordionOpen, setAccordionOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [catalogue, setCatalogue] = useState({ status: "idle", services: [] });
  const dropdown = useRef(null);
  const serviceTrigger = useRef(null);
  const menuTrigger = useRef(null);
  const dialog = useRef(null);
  const closeButton = useRef(null);
  const closeTimer = useRef(null);
  const requested = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; clearTimeout(closeTimer.current); };
  }, []);

  const loadServices = () => {
    if (requested.current) return;
    requested.current = true;
    setCatalogue({ status: "loading", services: [] });
    publicServices.getPublicServices().then((data) => {
      if (!mounted.current) return;
      const rows = Array.isArray(data) ? data : data.services || data.data || [];
      setCatalogue({ status: "ready", services: rows.filter((row) => row.isActive !== false)
        .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0)) });
    }).catch(() => {
      if (mounted.current) setCatalogue({ status: "error", services: [] });
      requested.current = false;
    });
  };

  useEffect(() => {
    if (!dropdownOpen) return;
    const outside = (event) => {
      if (!dropdown.current?.contains(event.target)) setDropdownOpen(false);
    };
    const escape = (event) => {
      if (event.key === "Escape") {
        setDropdownOpen(false);
        serviceTrigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [dropdownOpen]);

  useEffect(() => {
    const desktop = matchMedia("(min-width: 1024px)");
    const onResize = () => {
      if (desktop.matches) dialog.current?.close();
      else setDropdownOpen(false);
    };
    desktop.addEventListener("change", onResize);
    return () => desktop.removeEventListener("change", onResize);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = previous; };
  }, [menuOpen]);

  const openServices = () => {
    clearTimeout(closeTimer.current);
    setDropdownOpen(true);
    loadServices();
  };
  const closeMenu = () => dialog.current?.close();
  const openMenu = () => {
    setDropdownOpen(false);
    dialog.current.showModal();
    setMenuOpen(true);
    closeButton.current?.focus();
  };
  const serviceLinks = (mobile = false) => <>
    <Link className="g2-service-all" to="/services" onClick={closeMenu}>
      <span>Explore all services<small>One team. Every touchpoint.</small></span><ArrowRight size={18} aria-hidden="true" />
    </Link>
    <div className="g2-service-list">
      {catalogue.status === "loading" && <p className="g2-service-note" role="status">Loading services...</p>}
      {catalogue.status === "error" && <div className="g2-service-note">The catalogue is taking a moment. <button type="button" onClick={loadServices}>Try again</button></div>}
      {catalogue.status === "ready" && !catalogue.services.length && <p className="g2-service-note">Explore our services or talk to our team.</p>}
      {catalogue.services.map((service, index) => <Link key={service._id || service.slug || index}
        to={`/services#${encodeURIComponent(service._id || service.id || service.slug || `service-${index + 1}`)}`}
        onClick={() => { setDropdownOpen(false); if (mobile) closeMenu(); }} className="g2-service-link">
        <span className="g2-service-number">{String(index + 1).padStart(2, "0")}</span>
        <span>{service.name}</span><ArrowRight size={16} aria-hidden="true" />
      </Link>)}
    </div>
  </>;

  return <>
    <header className="g2-header">
      <div className="g2-header-inner">
        <Link to="/" className="g2-brand" aria-label="Glow Ventures home"><img src="/Logo.png" width="866" height="288" alt="Glow Ventures" /></Link>
        <nav className="g2-nav" aria-label="Primary navigation">
          <Link to="/" className="g2-nav-link g2-nav-active" aria-current="page">Home</Link>
          <div ref={dropdown} className="g2-services" onPointerEnter={(event) => { if (event.pointerType === "mouse") openServices(); }}
            onPointerLeave={() => { closeTimer.current = setTimeout(() => { if (!dropdown.current?.contains(document.activeElement)) setDropdownOpen(false); }, 180); }}
            onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDropdownOpen(false); }}
            onKeyDown={(event) => {
              if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
              event.preventDefault();
              openServices();
              requestAnimationFrame(() => {
                const links = Array.from(dropdown.current.querySelectorAll(".g2-service-panel a, .g2-service-panel button"));
                const current = links.indexOf(document.activeElement);
                const index = event.key === "Home" ? 0 : event.key === "End" ? links.length - 1 : event.key === "ArrowUp" ? (current <= 0 ? links.length - 1 : current - 1) : (current + 1) % links.length;
                links[index]?.focus();
              });
            }}>
            <button ref={serviceTrigger} className="g2-nav-link g2-services-trigger" type="button" aria-expanded={dropdownOpen} aria-controls="g2-service-panel"
              onClick={() => { clearTimeout(closeTimer.current); if (!dropdownOpen) loadServices(); setDropdownOpen(!dropdownOpen); }}>
              Services<ChevronDown size={14} aria-hidden="true" />
            </button>
            <div id="g2-service-panel" className="g2-service-panel" data-open={dropdownOpen} inert={!dropdownOpen} aria-hidden={!dropdownOpen}>
              <p className="g2-panel-label">Built around your next move</p>{serviceLinks()}
            </div>
          </div>
          <Link to="/about" className="g2-nav-link">About</Link>
          <Link to="/contact" className="g2-nav-link">Contact</Link>
        </nav>
        <div className="g2-header-actions">
          <ButtonWithIcon asChild><AccountLink to="/login">Login</AccountLink></ButtonWithIcon>
          <button ref={menuTrigger} className="g2-menu-trigger" type="button" onClick={openMenu} aria-label="Open menu" aria-expanded={menuOpen} aria-controls="g2-mobile-menu"><span>Menu</span><i aria-hidden="true"><b /><b /></i></button>
        </div>
      </div>
    </header>
    {createPortal(<dialog ref={dialog} id="g2-mobile-menu" className="g2-mobile-menu" aria-labelledby="g2-menu-title"
      onClose={() => { setMenuOpen(false); setAccordionOpen(false); if (!matchMedia("(min-width: 1024px)").matches) menuTrigger.current?.focus(); }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const box = event.currentTarget.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) closeMenu();
      }}>
      <div className="g2-mobile-top"><Link to="/" className="g2-brand" onClick={closeMenu}><img src="/Logo.png" width="866" height="288" alt="Glow Ventures home" /></Link><button ref={closeButton} className="g2-close" type="button" onClick={closeMenu} aria-label="Close menu"><X size={20} aria-hidden="true" /></button></div>
      <div className="g2-mobile-content"><p id="g2-menu-title" className="g2-panel-label">A little direction. A lot of possibility.</p>
        <nav aria-label="Mobile navigation">
          <Link to="/" className="g2-mobile-link" aria-current="page" onClick={closeMenu}><small>01</small><span>Home</span><ArrowRight size={23} aria-hidden="true" /></Link>
          <button className="g2-mobile-link g2-mobile-services" type="button" aria-expanded={accordionOpen} aria-controls="g2-mobile-services" onClick={() => { if (!accordionOpen) loadServices(); setAccordionOpen(!accordionOpen); }}><small>02</small><span>Services</span><ChevronDown size={23} aria-hidden="true" /></button>
          <div id="g2-mobile-services" className="g2-mobile-service-list" hidden={!accordionOpen}>{serviceLinks(true)}</div>
          <Link to="/about" className="g2-mobile-link" onClick={closeMenu}><small>03</small><span>About</span><ArrowRight size={23} aria-hidden="true" /></Link>
          <Link to="/contact" className="g2-mobile-link" onClick={closeMenu}><small>04</small><span>Contact</span><ArrowRight size={23} aria-hidden="true" /></Link>
        </nav>
        <div className="g2-mobile-bottom"><ButtonWithIcon asChild fullWidth><AccountLink to="/login" onClick={closeMenu}>Login</AccountLink></ButtonWithIcon><a href="mailto:team@glowventures.org">team@glowventures.org</a></div>
      </div>
    </dialog>, document.body)}
  </>;
}
