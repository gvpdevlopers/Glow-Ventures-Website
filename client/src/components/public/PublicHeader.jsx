import { ButtonWithIcon } from "../ui/button-witn-icon";
import ServiceNavigation from "./ServiceNavigation";
import AccountLink from "./AccountLink";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ArrowRight, X } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import useHydrated from "./useHydrated";
import "../../styles/public-header.css";

const navItems = [
  { label: "Home", path: "/" },
  { label: "Services", path: "/services" },
  { label: "Work", path: "/work" },
  { label: "About", path: "/about" },
  { label: "Contact", path: "/contact" },
];

const PublicHeader = () => {
  const { pathname } = useLocation();
  const currentPath = pathname.replace(/\/$/, "") || "/";
  const reduceMotion = useReducedMotion();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const hydrated = useHydrated();
  const headerRef = useRef(null);
  const dialogRef = useRef(null);
  const triggerRef = useRef(null);
  const closeRef = useRef(null);
  const exitAnimation = useRef(null);

  useEffect(() => {
    const header = headerRef.current;
    let frame = 0;
    let scrolled = window.scrollY > 88;
    let previousY = window.scrollY, travel = 0, direction = 0;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const show = () => {
      if (header.dataset.scrollHidden !== "false") header.dataset.scrollHidden = "false";
    };
    const paint = () => {
      frame = 0;
      const y = Math.max(0, Math.min(window.scrollY, document.documentElement.scrollHeight - innerHeight));
      const delta = y - previousY;
      previousY = y;
      const interacting = dialogRef.current?.open || header.querySelector('[aria-expanded="true"], :focus-visible') || header.matches(":hover");
      if (motion.matches || y < 180 || interacting) {
        show(); travel = 0; direction = 0;
      } else if (Math.abs(delta) > .5) {
        const nextDirection = Math.sign(delta);
        travel = nextDirection === direction ? travel + Math.abs(delta) : Math.abs(delta);
        direction = nextDirection;
        if (direction < 0 && travel >= 12) show();
        else if (direction > 0 && travel >= 64 && header.dataset.scrollHidden !== "true") header.dataset.scrollHidden = "true";
      }
      // Hysteresis avoids flicker around the floating-state threshold.
      const next = window.scrollY > (scrolled ? 56 : 88);
      if (next !== scrolled || header.dataset.scrolled !== String(next)) {
        scrolled = next;
        header.dataset.scrolled = String(next);
      }
    };
    const update = () => { if (!frame) frame = requestAnimationFrame(paint); };
    show(); paint();
    const disclosures = new MutationObserver(update);
    disclosures.observe(header, { subtree: true, attributes: true, attributeFilter: ["aria-expanded"] });
    header.addEventListener("focusin", update);
    header.addEventListener("focusout", update);
    motion.addEventListener("change", update);
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update); cancelAnimationFrame(frame);
      header.removeEventListener("focusin", update); header.removeEventListener("focusout", update);
      motion.removeEventListener("change", update); disclosures.disconnect();
    };
  }, [currentPath]);

  // A native modal supplies focus containment and an inert page behind the menu.
  useEffect(() => {
    if (!isMenuOpen) return;
    const root = document.documentElement;
    const body = document.body;
    const previous = {
      rootOverflow: root.style.overflow,
      bodyOverflow: body.style.overflow,
      bodyPadding: body.style.paddingRight,
    };
    const gutter = Math.max(0, window.innerWidth - root.clientWidth);
    if (gutter) {
      body.style.paddingRight = `${parseFloat(getComputedStyle(body).paddingRight) + gutter}px`;
    }
    root.style.overflow = "hidden";
    body.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous.rootOverflow;
      body.style.overflow = previous.bodyOverflow;
      body.style.paddingRight = previous.bodyPadding;
    };
  }, [isMenuOpen]);

  // Close after history/programmatic navigation too, not just a menu-link click.
  useEffect(() => {
    dialogRef.current?.close();
  }, [pathname]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 960px)");
    const closeOnDesktop = () => {
      if (desktop.matches) dialogRef.current?.close();
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => {
      desktop.removeEventListener("change", closeOnDesktop);
      exitAnimation.current?.cancel();
    };
  }, []);

  const openMenu = () => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    exitAnimation.current?.cancel();
    dialog.showModal();
    setIsMenuOpen(true);
    closeRef.current?.focus({ preventScroll: true });
  };

  const closeMenu = useCallback(() => {
    const dialog = dialogRef.current;
    if (!dialog?.open || exitAnimation.current?.playState === "running") return;
    if (reduceMotion || !dialog.animate) {
      dialog.close();
      return;
    }
    const animation = dialog.animate(
      [{ opacity: 1, transform: "translateY(0)" }, { opacity: 0, transform: "translateY(-8px)" }],
      { duration: 220, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" },
    );
    exitAnimation.current = animation;
    animation.finished.then(() => {
      if (dialog.open) dialog.close();
      animation.cancel();
    }).catch(() => {});
  }, [reduceMotion]);

  const handleClosed = () => {
    exitAnimation.current?.cancel();
    setIsMenuOpen(false);
    // Resizing to desktop hides the trigger; do not focus a hidden element.
    if (!window.matchMedia("(min-width: 960px)").matches) {
      triggerRef.current?.focus({ preventScroll: true });
    }
  };

  const mobileMenu = (
    <dialog
      id="gv-public-menu"
      ref={dialogRef}
      className={`gv-navigation-dialog${pathname === "/" ? " gv-navigation-dialog--main-home" : ""} gv-navigation-dialog--adaptive`}
      aria-labelledby="gv-menu-title"
      onClose={handleClosed}
      onCancel={(event) => { event.preventDefault(); closeMenu(); }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const controls = Array.from(event.currentTarget.querySelectorAll("a[href], button:not([disabled])")).filter((element) => element.getClientRects().length > 0 && !element.closest("[inert]"));
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault(); last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault(); first?.focus();
        }
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeMenu();
      }}
    >
      <div className="gv-menu-top">
        <Link to="/" className="gv-header-brand" aria-label="Glow Ventures home" onClick={closeMenu}>
          <img src="/Logo.webp" alt="Glow Ventures" width="866" height="288" />
        </Link>
        <button ref={closeRef} type="button" className="gv-menu-close" onClick={closeMenu} aria-label="Close menu"><X size={19} strokeWidth={1.6} aria-hidden="true" /></button>
      </div>
      <div className="gv-menu-content">
        <h2 id="gv-menu-title" className="gv-sr-only">Site menu</h2>
        <nav aria-label="Mobile navigation">
          {navItems.map((item, index) => item.path === "/services" ? (
            <ServiceNavigation homeOne key={item.path} mobile onNavigate={closeMenu} active={currentPath === "/services" || currentPath.startsWith("/services/")} />
          ) : (
            <NavLink key={item.path} to={item.path} end={item.path === "/"} onClick={closeMenu} className="gv-mobile-link">
              <span className="gv-menu-number" aria-hidden="true">0{index + 1}</span>
              <span>{item.label}</span>
              <ArrowRight size={22} strokeWidth={1.4} aria-hidden="true" />
            </NavLink>
          ))}
        </nav>
        <div className="gv-menu-bottom">
          <ButtonWithIcon asChild fullWidth><Link to="/contact" onClick={closeMenu}>Let&apos;s talk</Link></ButtonWithIcon>
          <AccountLink to="/login" onClick={closeMenu} className="gv-menu-login">Client login</AccountLink>
        </div>
      </div>
    </dialog>
  );

  return (
    <>
      <header ref={headerRef} className={`gv-header${pathname === "/" ? " gv-header--hero" : ""} gv-header--adaptive`} data-scrolled="false">
        <div className="gv-header-inner">
          <Link className="gv-header-brand" to="/" aria-label="Glow Ventures home">
            <img src="/Logo.webp" alt="Glow Ventures" width="866" height="288" />
          </Link>
          <nav className="gv-header-nav" aria-label="Primary navigation">
            {navItems.map((item) => item.path === "/services" ? (
              <ServiceNavigation homeOne key={item.path} active={currentPath === "/services" || currentPath.startsWith("/services/")} />
            ) : (
              <NavLink key={item.path} to={item.path} end={item.path === "/"} className="gv-header-link">
                {({ isActive }) => <>
                  {isActive && <span className="gv-nav-active" aria-hidden="true" />}
                  <span className="gv-nav-label"><span>{item.label}</span><span aria-hidden="true">{item.label}</span></span>
                </>}
              </NavLink>
            ))}
          </nav>
          <div className="gv-header-actions">
            <ButtonWithIcon asChild><Link to="/contact">Let’s talk</Link></ButtonWithIcon>
            <button ref={triggerRef} type="button" className="gv-menu-trigger" aria-label="Open menu" aria-expanded={isMenuOpen} aria-controls="gv-public-menu" onClick={openMenu}>
              <span>Menu</span><span className="gv-menu-lines" aria-hidden="true"><i /><i /></span>
            </button>
          </div>
        </div>
      </header>
      {hydrated && createPortal(mobileMenu, document.body)}
    </>
  );
};

export default PublicHeader;
