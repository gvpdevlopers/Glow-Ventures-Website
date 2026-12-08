import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ArrowRight, X } from "lucide-react";
import AccountLink from "../AccountLink";
import "../../../styles/home-two-navigation.css";

const navigation = [
  { label: "Home", path: "/home-2" },
  { label: "Services", path: "/services" },
  { label: "About", path: "/about" },
  { label: "Contact", path: "/contact" },
];

export default function HomeTwoNavigation() {
  const { pathname } = useLocation();
  const headerRef = useRef(null);
  const dialogRef = useRef(null);
  const triggerRef = useRef(null);
  const closeRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const header = headerRef.current;
    const update = () => {
      const scrolled = String(window.scrollY > 16);
      if (header.dataset.scrolled !== scrolled) header.dataset.scrolled = scrolled;
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  useEffect(() => {
    dialogRef.current?.close();
  }, [pathname]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 860px)");
    const closeOnDesktop = () => {
      if (desktop.matches) dialogRef.current?.close();
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const root = document.documentElement;
    const body = document.body;
    const previous = {
      rootOverflow: root.style.overflow,
      bodyOverflow: body.style.overflow,
      bodyPadding: body.style.paddingRight,
    };
    const gutter = Math.max(0, window.innerWidth - root.clientWidth);
    if (gutter) body.style.paddingRight = `${parseFloat(getComputedStyle(body).paddingRight) + gutter}px`;
    root.style.overflow = "hidden";
    body.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous.rootOverflow;
      body.style.overflow = previous.bodyOverflow;
      body.style.paddingRight = previous.bodyPadding;
    };
  }, [menuOpen]);

  const openMenu = () => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    setMenuOpen(true);
    closeRef.current?.focus({ preventScroll: true });
  };
  const closeMenu = () => dialogRef.current?.close();
  const handleClose = () => {
    setMenuOpen(false);
    if (!window.matchMedia("(min-width: 860px)").matches) triggerRef.current?.focus({ preventScroll: true });
  };

  return <>
    <header ref={headerRef} className="gv2-nav" data-scrolled="false">
      <div className="gv2-nav__inner">
        <Link className="gv2-nav__brand" to="/home-2" aria-label="Glow Ventures Home 2">
          <img src="/Logo.png" alt="Glow Ventures" width="866" height="288" />
        </Link>
        <nav className="gv2-nav__links" aria-label="Primary navigation">
          {navigation.map(({ label, path }) => <NavLink key={path} to={path} end className="gv2-nav__link">{label}</NavLink>)}
        </nav>
        <div className="gv2-nav__actions">
          <AccountLink className="gv2-nav__login" to="/login"><span>Login</span><span className="gv2-nav__login-arrow"><ArrowRight size={15} strokeWidth={1.7} aria-hidden="true" /></span></AccountLink>
          <button ref={triggerRef} className="gv2-nav__menu-button" type="button" aria-label="Open navigation menu" aria-controls="gv2-navigation-menu" aria-expanded={menuOpen} onClick={openMenu}>
            <span aria-hidden="true"><i /><i /></span>
          </button>
        </div>
      </div>
    </header>
    {createPortal(<dialog ref={dialogRef} id="gv2-navigation-menu" className="gv2-nav-dialog" aria-labelledby="gv2-navigation-title" onClose={handleClose}>
      <div className="gv2-nav-dialog__top">
        <Link className="gv2-nav__brand" to="/home-2" onClick={closeMenu}><img src="/Logo.png" alt="Glow Ventures Home 2" width="866" height="288" /></Link>
        <button ref={closeRef} className="gv2-nav-dialog__close" type="button" aria-label="Close navigation menu" onClick={closeMenu}><X size={21} strokeWidth={1.6} aria-hidden="true" /></button>
      </div>
      <div className="gv2-nav-dialog__body">
        <p id="gv2-navigation-title" className="gv2-nav-dialog__eyebrow">Explore Glow Ventures</p>
        <nav aria-label="Mobile navigation">
          {navigation.map(({ label, path }, index) => <NavLink key={path} to={path} end className="gv2-nav-dialog__link" onClick={closeMenu}>
            <span className="gv2-nav-dialog__number" aria-hidden="true">0{index + 1}</span><span>{label}</span><ArrowRight size={24} strokeWidth={1.3} aria-hidden="true" />
          </NavLink>)}
        </nav>
        <div className="gv2-nav-dialog__contact"><span>Let’s make your next move.</span><a href="mailto:team@glowventures.org">team@glowventures.org<ArrowRight size={16} aria-hidden="true" /></a></div>
      </div>
    </dialog>, document.body)}
  </>;
}
