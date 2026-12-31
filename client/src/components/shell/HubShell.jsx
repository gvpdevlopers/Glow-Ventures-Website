import { Suspense, useEffect, useId, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "framer-motion";
import { ChevronDown, ChevronLeft, ChevronRight, ClipboardList, ExternalLink, House, ListChecks, LogOut, Menu, Monitor, Moon, Plus, Search, Sun, X } from "lucide-react";
import { ModuleMark } from "../dash/brand";
import { SkeletonPage } from "../dash/Skeleton";
import CommandPalette from "./CommandPalette";
import ShortcutsHelp from "./ShortcutsHelp";
import NotificationBell from "./NotificationBell";
import { shortcutKeys, shortcutLabel } from "./shortcut";
import useHubKeyboard from "./useHubKeyboard";
import { useDashboardTheme, useThemePreference } from "../../theme/hubTheme";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import "../../styles/hub-theme.css";
import "../../styles/hub-shell.css";
import { BASE, EASE, FAST } from "../../utils/motion";
import { watchLinkIntent } from "../../utils/preload";
import { TabPageContext } from "./tabPage";

/**
 * The frame around every signed-in screen (Ink and tint): an ink top bar with one tab per module,
 * a light strip with the current module's pages, then the page. Phones keep the drawer and tab bar.
 *
 * `sections` is a list of { label?, menu?, items } where an item is either a link
 * ({ to, label, icon, end?, external? }) or a module group ({ label, icon, module?, items }).
 * A `menu` section (Admin) sits in the account menu instead of the top bar.
 */
/** Two initials, as "GV" for Glow Ventures; one when the name is a single word. */
const initialsOf = (name) => (name || "Glow Ventures").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase() || "G";

export default function HubShell({ sections, user, onLogout }) {
  useHubKeyboard();
  useDashboardTheme();
  const { pathname } = useLocation();
  // The drawer remembers the page it was opened on, so moving to another page closes it.
  const [drawerAt, setDrawerAt] = useState(null);
  const drawer = drawerAt === pathname;
  const setDrawer = (open) => setDrawerAt(open ? pathname : null);
  const crumbs = findCrumbs(sections, pathname);
  const tabs = phoneTabs(sections, pathname);
  const group = currentGroup(sections, pathname);
  useDocumentTitle(tabTitle(crumbs, user));
  const [palette, setPalette] = useState(false);
  // "?" opens the shortcut list: typed here, sent up by a module frame, or chosen in Ctrl K.
  const [keysHelp, setKeysHelp] = useState(false);
  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== "?" || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      const active = document.activeElement;
      if (active instanceof HTMLElement && (active.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(active.tagName))) return;
      if (document.querySelector("dialog[open]")) return;
      event.preventDefault();
      setKeysHelp(true);
    };
    const onHelp = () => setKeysHelp(true);
    const onMessage = (event) => { if (event.origin === window.location.origin && event.data?.type === "glow:help") setKeysHelp(true); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("glow:help", onHelp);
    window.addEventListener("message", onMessage);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("glow:help", onHelp); window.removeEventListener("message", onMessage); };
  }, []);
  // A module frame reports when it shows a dialog; the shell dims around it until the frame says it closed.
  // Tied to the page it was reported on, so leaving that page clears it.
  const [frameModalAt, setFrameModalAt] = useState(null);
  const frameModal = frameModalAt === pathname;

  // Hovering, focusing or touching a link starts loading that page's code.
  useEffect(() => watchLinkIntent(), []);

  useEffect(() => {
    const onMessage = (event) => {
      if (event.origin !== window.location.origin || event.source === window || event.data?.type !== "glow:modal") return;
      setFrameModalAt(event.data.open ? pathname : null);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [pathname]);

  useEffect(() => {
    if (!drawer) return undefined;
    const onKey = (event) => { if (event.key === "Escape") setDrawerAt(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer]);

  // Desktop: the content area scrolls, not the window (styles/hub-shell.css). Until something in it has
  // focus, the browser sends scrolling keys to the window, which doesn't move; pass them on.
  useEffect(() => {
    const onKey = (event) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      const fromPage = target === document.body || target === document.documentElement;
      const fromHeader = target instanceof Element && target.closest(".hub-chrome") && (event.key === "PageDown" || event.key === "PageUp");
      if (!fromPage && !fromHeader) return;
      const main = document.getElementById("hub-main");
      if (!main || !/(auto|scroll)/.test(getComputedStyle(main).overflowY)) return;
      const page = main.clientHeight * 0.9;
      const moves = { PageDown: page, PageUp: -page, " ": event.shiftKey ? -page : page, ArrowDown: 40, ArrowUp: -40 };
      if (event.key === "Home") main.scrollTo({ top: 0 });
      else if (event.key === "End") main.scrollTo({ top: main.scrollHeight });
      else if (event.key in moves) main.scrollBy({ top: moves[event.key] });
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // reducedMotion="user": with Reduce motion on, Framer Motion keeps fades and drops movement.
  return (
    <MotionConfig reducedMotion="user">
    <div className={`dashboard-ui hub-shell${frameModal ? " hub-shell--frame-modal" : ""}${tabs ? " hub-shell--tabs" : ""}${group ? " hub-shell--subnav" : ""}`}>
      <a className="hub-skip" href="#hub-main">Skip to content</a>
      <Sidebar sections={sections} user={user} onLogout={onLogout} open={drawer} onClose={() => setDrawer(false)} />
      <AnimatePresence>
        {drawer && <motion.button key="scrim" type="button" aria-label="Close menu" className="hub-scrim"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: BASE }}
          onClick={() => setDrawer(false)} />}
      </AnimatePresence>
      <div className="hub-body">
        <header className="hub-chrome">
          <div className="hub-topbar">
            <button type="button" className="hub-icon-button hub-only-mobile hub-menu-button" aria-label="Open menu" aria-expanded={drawer} onClick={() => setDrawer(true)}><Menu size={18} /></button>
            <Link to={homeOf(sections)} className="hub-brand" aria-label="Glow Ventures, home"><img src="/Logo.png" alt="" className="hub-brand__logo" width="120" height="40" /></Link>
            <ModuleTabs sections={sections} />
            <span className="hub-topbar__divider" aria-hidden="true" />
            <button type="button" className="hub-jump" onClick={() => setPalette(true)} aria-haspopup="dialog" aria-keyshortcuts={shortcutKeys}>
              <Search size={15} aria-hidden="true" /><span className="hub-jump__text">Search</span><kbd>{shortcutLabel}</kbd>
            </button>
            {["admin", "employee", "client"].includes(user?.role) && <NotificationBell user={user} />}
            <ThemeToggle />
            <AccountMenu sections={sections} user={user} onLogout={onLogout} />
          </div>
          {group && <PageTabs group={group} />}
        </header>
        <CommandPalette sections={sections} user={user} open={palette} onOpenChange={setPalette} />
        <ShortcutsHelp open={keysHelp} onClose={() => setKeysHelp(false)} />
        <main id="hub-main" tabIndex={-1} className="hub-main">
          {/* A module keeps one key across its pages, so its frame is not reloaded on every click. */}
          <div key={pathname.startsWith("/m/") ? pathname.split("/").slice(0, 3).join("/") : pathname} className="hub-enter">
            <TabPageContext.Provider value={isTabPage(sections, group, pathname)}><Suspense fallback={<SkeletonPage />}><Outlet /></Suspense></TabPageContext.Provider>
          </div>
        </main>
        {tabs && <PhoneTabs tabs={tabs} menuOpen={drawer} onSearch={() => setPalette(true)} onMenu={() => setDrawer(true)} />}
      </div>
    </div>
    </MotionConfig>
  );
}

// Phones: the places people use most sit under the thumb, then Search and the full menu.
const TAB_PLACES = [
  { paths: ["/hub", "/dashboard"], label: "Home", icon: House, exact: true },
  { paths: ["/admin/orders", "/staff/orders", "/dashboard/orders"], label: "Orders", icon: ClipboardList },
  { paths: ["/m/tasks"], label: "Tasks", icon: ListChecks, match: "/m/tasks" },
  { paths: ["/dashboard/new-order"], label: "New order", icon: Plus },
];

/** The phone tab bar for these sections, or null where it doesn't belong (Cash Book has its own). */
function phoneTabs(sections, pathname) {
  if (pathname.startsWith("/m/cashbook")) return null;
  const leaves = [];
  const visit = (items) => items.forEach((item) => (item.items ? visit(item.items) : leaves.push(item)));
  sections.forEach((section) => visit(section.items));
  const path = trimSlash(pathname);
  const places = TAB_PLACES.map((place) => {
    const leaf = leaves.find((item) => place.paths.includes(item.to));
    if (!leaf) return null;
    const current = place.exact ? path === leaf.to : under(place.match || leaf.to, path);
    return { to: leaf.to, label: place.label, icon: place.icon, current };
  }).filter(Boolean).slice(0, 3);
  return places.length ? places : null;
}

function PhoneTabs({ tabs, menuOpen, onSearch, onMenu }) {
  return <nav className="hub-tabs" aria-label="Quick links" style={{ "--tab-count": tabs.length + 2 }}>
    {tabs.map((tab) => {
      const Icon = tab.icon;
      // A plain Link: NavLink would also mark Home current on every page under /dashboard.
      return <Link key={tab.to} to={tab.to} className="hub-tab" aria-current={tab.current ? "page" : undefined}>
        <Icon size={20} strokeWidth={1.75} aria-hidden="true" /><span>{tab.label}</span>
      </Link>;
    })}
    <button type="button" className="hub-tab" onClick={onSearch} aria-haspopup="dialog"><Search size={20} strokeWidth={1.75} aria-hidden="true" /><span>Search</span></button>
    <button type="button" className="hub-tab" onClick={onMenu} aria-expanded={menuOpen}><Menu size={20} strokeWidth={1.75} aria-hidden="true" /><span>Menu</span></button>
  </nav>;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function Sidebar({ sections, user, onLogout, open, onClose }) {
  const panel = useRef(null);
  const closeButton = useRef(null);
  // While open the menu holds focus: it starts on Close, Tab cycles inside, and closing returns
  // focus to whatever opened it. While closed it is inert, so Tab never lands on its hidden links.
  useEffect(() => {
    if (!open) return undefined;
    const opener = document.activeElement;
    closeButton.current?.focus();
    const onKey = (event) => {
      if (event.key !== "Tab" || !panel.current) return;
      const items = [...panel.current.querySelectorAll(FOCUSABLE)].filter((item) => item.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || !panel.current.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !panel.current.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [open]);
  return (
    <aside ref={panel} className="hub-sidebar" data-open={open || undefined} aria-label="Main"
      inert={!open} role={open ? "dialog" : undefined} aria-modal={open ? "true" : undefined}>
      <div className="hub-sidebar__brand">
        <img src="/Logo.png" alt="Glow Ventures" className="hub-logo" width="132" height="34" />
        <button ref={closeButton} type="button" className="hub-icon-button hub-only-mobile" aria-label="Close menu" onClick={onClose}><X size={18} /></button>
      </div>
      <nav className="hub-nav">
        {sections.map((section, index) => section.items.length > 0 && <div key={section.label || index} className="hub-nav__section">
          {section.label && <p className="hub-nav__label">{section.label}</p>}
          <ul>{section.items.map((item) => <li key={item.to || item.label}>{item.items ? <NavGroup group={item} /> : <NavItem item={item} />}</li>)}</ul>
        </div>)}
      </nav>
      <UserMenu user={user} onLogout={onLogout} />
    </aside>
  );
}

function NavGroup({ group }) {
  const { pathname } = useLocation();
  const holdsCurrent = group.items.some((item) => matches(item, pathname));
  const [open, setOpen] = useState(holdsCurrent);
  const reduce = useReducedMotion();
  const id = useId();
  // Opens again when navigation lands on one of its pages.
  const [wasCurrent, setWasCurrent] = useState(holdsCurrent);
  if (wasCurrent !== holdsCurrent) { setWasCurrent(holdsCurrent); if (holdsCurrent) setOpen(true); }
  const Icon = group.icon;
  return <>
    <button type="button" className="hub-nav__item hub-nav__group" data-current={holdsCurrent || undefined} aria-expanded={open} aria-controls={id} onClick={() => setOpen((value) => !value)}>
      {Icon && <Icon size={17} strokeWidth={1.75} aria-hidden="true" />}
      <span>{group.label}</span>
      <ChevronRight size={15} className="hub-nav__chevron" aria-hidden="true" />
    </button>
    <AnimatePresence initial={false}>
      {open && <motion.ul id={id} className="hub-nav__sub" key="sub"
        initial={reduce ? false : { height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={reduce ? undefined : { height: 0, opacity: 0 }}
        transition={{ duration: BASE, ease: EASE }}>
        {group.items.flatMap((item) => item.menu || [item]).map((item) => <li key={item.to}><NavItem item={item} nested /></li>)}
      </motion.ul>}
    </AnimatePresence>
  </>;
}

function NavItem({ item, nested = false }) {
  const { pathname } = useLocation();
  // A screen that is not in the sidebar lights up the item it belongs to.
  const viaAlias = Boolean(aliasOf(item, pathname)) || (item.end && pathname !== item.to && trimSlash(pathname) === item.to);
  const Icon = item.icon;
  if (item.external) return <a className="hub-nav__item" href={item.to} target="_blank" rel="noopener noreferrer">
    {Icon && <Icon size={17} strokeWidth={1.75} aria-hidden="true" />}<span>{item.label}</span>
  </a>;
  return <NavLink to={item.to} end={item.end} className={`hub-nav__item${nested ? " hub-nav__item--nested" : ""}${viaAlias ? " active" : ""}`}>
    {({ isActive }) => <>
      {(isActive || viaAlias) && <motion.span layoutId="hub-nav-active" className="hub-nav__active" transition={{ type: "spring", stiffness: 520, damping: 40 }} />}
      {!nested && Icon && <Icon size={17} strokeWidth={1.75} aria-hidden="true" />}
      <span>{item.label}</span>
    </>}
  </NavLink>;
}

/** Desktop: one tab per module (and plain links), each with its module's tint. */
function ModuleTabs({ sections }) {
  const { pathname } = useLocation();
  const entries = sections.filter((section) => !section.menu).flatMap((section) => section.items);
  return <nav className="hub-modtabs" aria-label="Modules">
    <ul>{entries.map((item) => {
      if (item.items) {
        const current = item.items.some((child) => matches(child, pathname));
        return <li key={item.label}><Link to={item.items[0].to} className="hub-modtab" aria-current={current ? "true" : undefined}>
          <span>{item.label}</span>
        </Link></li>;
      }
      if (item.external) return <li key={item.to}><a href={item.to} className="hub-modtab" target="_blank" rel="noopener noreferrer">
        <span>{item.label}</span><ExternalLink size={13} aria-hidden="true" /></a></li>;
      const current = matches(item, pathname);
      return <li key={item.to}><Link to={item.to} className="hub-modtab" aria-current={current ? "page" : undefined}><span>{item.label}</span></Link></li>;
    })}</ul>
  </nav>;
}

/** The current module's pages, as tabs under the top bar. Scrolls sideways when there are many: the
    side with hidden tabs fades and, with a mouse, gets a scroll button. */
function PageTabs({ group }) {
  const { pathname } = useLocation();
  const ref = useRef(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  // Keep the current tab in view when the strip scrolls (CTR has eleven pages).
  useEffect(() => {
    const current = ref.current?.querySelector("[aria-current='page']");
    if (!current) return;
    const strip = ref.current;
    const box = strip.getBoundingClientRect();
    const tab = current.getBoundingClientRect();
    const left = strip.scrollLeft + (tab.left - box.left) - (box.width - tab.width) / 2;
    strip.scrollTo({ left: Math.max(0, left), behavior: "auto" });
  }, [pathname]);
  // Which sides have tabs out of view.
  useEffect(() => {
    const strip = ref.current;
    if (!strip) return undefined;
    const measure = () => {
      const left = strip.scrollLeft > 2;
      const right = strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 2;
      setEdges((was) => (was.left === left && was.right === right ? was : { left, right }));
    };
    measure();
    strip.addEventListener("scroll", measure, { passive: true });
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    observer?.observe(strip);
    return () => { strip.removeEventListener("scroll", measure); observer?.disconnect(); };
  }, [group.items.length]);
  const page = (direction) => {
    const strip = ref.current;
    if (strip) strip.scrollBy({ left: direction * strip.clientWidth * 0.7, behavior: "smooth" });
  };
  // The buttons repeat what scrolling and Tab already do, so they stay out of the tab order.
  // Modules with many pages (CTR Monitor) get a tighter strip so more tabs fit.
  return <nav className="hub-pagetabs" data-dense={group.items.length > 8 || undefined} aria-label={`${group.label} pages`}>
    <span className="hub-pagetabs__module">{group.module && <ModuleMark module={group.module} />}{group.label}</span>
    <div className="hub-pagetabs__strip" data-left={edges.left || undefined} data-right={edges.right || undefined}>
      {edges.left && <button type="button" className="hub-pagetabs__scroll" data-side="left" tabIndex={-1} aria-hidden="true" onClick={() => page(-1)}><ChevronLeft size={16} /></button>}
      <ul ref={ref}>{group.items.map((item) => {
        const current = matches(item, pathname) && bestMatch(group.items, pathname) === item;
        if (item.menu) return <li key={item.to}><TabMenu item={item} current={current} /></li>;
        return <li key={item.to}><Link to={item.to} className="hub-pagetab" aria-current={current ? "page" : undefined}>
          {item.label}
          {current && <motion.span layoutId="hub-pagetab-line" className="hub-pagetab__line" transition={{ type: "spring", stiffness: 520, damping: 42 }} />}
        </Link></li>;
      })}</ul>
      {edges.right && <button type="button" className="hub-pagetabs__scroll" data-side="right" tabIndex={-1} aria-hidden="true" onClick={() => page(1)}><ChevronRight size={16} /></button>}
    </div>
  </nav>;
}

/** A page tab that holds several pages (CTR's Analytics, Accounts): the name opens the first page,
    the chevron lists them all. The list sits outside the scrolling strip so it is never clipped. */
function TabMenu({ item, current }) {
  const { pathname } = useLocation();
  const [box, setBox] = useState(null);
  const button = useRef(null);
  const list = useRef(null);
  const id = useId();
  const close = (focus) => { setBox(null); if (focus) button.current?.focus(); };
  const [openedAt, setOpenedAt] = useState(pathname);
  if (box && openedAt !== pathname) { setBox(null); setOpenedAt(pathname); }
  useEffect(() => {
    if (!box) return undefined;
    list.current?.querySelector("a")?.focus();
    const onDown = (event) => { if (!list.current?.contains(event.target) && !button.current?.contains(event.target)) setBox(null); };
    const onKey = (event) => {
      if (event.key === "Escape") { event.preventDefault(); close(true); return; }
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      const links = [...(list.current?.querySelectorAll("a") || [])];
      const at = links.indexOf(document.activeElement);
      if (at < 0) return;
      event.preventDefault();
      links[(at + (event.key === "ArrowDown" ? 1 : -1) + links.length) % links.length].focus();
    };
    const onMove = () => setBox(null);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onMove);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); window.removeEventListener("resize", onMove); };
  }, [box]);
  const toggle = () => {
    if (box) { close(false); return; }
    const rect = button.current.closest(".hub-tabmenu").getBoundingClientRect();
    setOpenedAt(pathname);
    setBox({ left: rect.left, top: rect.bottom });
  };
  const child = bestMatch(item.menu, pathname);
  return <span className="hub-tabmenu" data-open={box ? "" : undefined}>
    <Link to={item.to} className="hub-pagetab hub-tabmenu__link" aria-current={current ? "page" : undefined}>
      {item.label}{current && child && <span className="sr-only">: {child.label}</span>}
      {current && <motion.span layoutId="hub-pagetab-line" className="hub-pagetab__line" transition={{ type: "spring", stiffness: 520, damping: 42 }} />}
    </Link>
    <button ref={button} type="button" className="hub-tabmenu__toggle" aria-expanded={Boolean(box)} aria-controls={id} aria-label={`${item.label} pages`} onClick={toggle}>
      <ChevronDown size={15} aria-hidden="true" />
    </button>
    {box && <ul ref={list} id={id} className="hub-tabmenu__list" style={{ left: box.left, top: box.top }} aria-label={`${item.label} pages`}>
      {item.menu.map((entry) => <li key={entry.to}><Link to={entry.to} aria-current={child === entry ? "page" : undefined}>{entry.label}</Link></li>)}
    </ul>}
  </span>;
}

/** Desktop account menu, top right: admin pages, theme and log out. */
function AccountMenu({ sections, user, onLogout }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const keyOpen = useRef(false);
  const { pathname } = useLocation();
  const { preference, setPreference } = useThemePreference();
  const id = useId();
  // Moving to another page closes it.
  const [openedAt, setOpenedAt] = useState(pathname);
  if (open && openedAt !== pathname) { setOpen(false); setOpenedAt(pathname); }
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event) => { if (!ref.current?.contains(event.target)) setOpen(false); };
    // Escape closes it; if focus was inside the menu it goes back to the button that opened it.
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      if (ref.current?.contains(document.activeElement)) ref.current.querySelector(":scope > button[aria-expanded]")?.focus();
      setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);
  const menuLinks = sections.filter((section) => section.menu).flatMap((section) => section.items);
  const initial = initialsOf(user?.name);
  return <div className="hub-account" ref={ref}>
    <button type="button" className="hub-account__button" aria-expanded={open} aria-controls={id} aria-label={`${initial}, account menu for ${user?.name || "Glow Ventures"}`}
      onClick={(event) => { setOpenedAt(pathname); keyOpen.current = event.detail === 0; setOpen((value) => !value); }}>
      <span className="hub-avatar" aria-hidden="true">{initial}</span><ChevronDown size={14} aria-hidden="true" />
    </button>
    <AnimatePresence>
      {open && <motion.div id={id} className="hub-account__menu"
        // Opened from the keyboard, focus goes to the first item; a mouse click leaves it on the button.
        ref={(node) => { if (node && keyOpen.current) { keyOpen.current = false; node.querySelector("a, button")?.focus(); } }} initial={{ opacity: 0, y: -4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4, scale: 0.98 }} transition={{ duration: FAST }}>
        <div className="hub-account__who"><strong>{user?.name || "Glow Ventures"}</strong><span>{roleLabel(user)} · {user?.email || user?.username}</span></div>
        {menuLinks.length > 0 && <ul className="hub-account__links">{menuLinks.map((item) => {
          const Icon = item.icon;
          return <li key={item.to}><Link to={item.to} className="hub-account__link" aria-current={matches(item, pathname) ? "page" : undefined}>{Icon && <Icon size={15} aria-hidden="true" />}{item.label}</Link></li>;
        })}</ul>}
        <div className="hub-segment" role="radiogroup" aria-label="Theme">
          {themeOptions.map(({ value, label, icon: Icon }) => <button key={value} type="button" role="radio" aria-checked={preference === value} onClick={(event) => { const box = event.currentTarget.getBoundingClientRect(); setPreference(value, { x: box.left + box.width / 2, y: box.top + box.height / 2 }); }}>
            {preference === value && <motion.span layoutId="hub-theme-pill-top" className="hub-segment__pill" transition={{ type: "spring", stiffness: 600, damping: 42 }} />}
            <Icon size={14} aria-hidden="true" /><span>{label}</span>
          </button>)}
        </div>
        <button type="button" className="hub-user__logout" onClick={onLogout}><LogOut size={15} aria-hidden="true" />Log out</button>
      </motion.div>}
    </AnimatePresence>
  </div>;
}

const themeOptions = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

function ThemeToggle() {
  const { theme, setPreference } = useThemePreference();
  const next = theme === "dark" ? "light" : "dark";
  return <button type="button" className="hub-icon-button hub-theme-toggle" onClick={(event) => {
    const box = event.currentTarget.getBoundingClientRect();
    setPreference(next, { x: box.left + box.width / 2, y: box.top + box.height / 2 });
  }} aria-label={`Switch to ${next} theme`} title={`Switch to ${next} theme`}>
    <AnimatePresence mode="wait" initial={false}>
      <motion.span key={theme} className="hub-theme-toggle__icon" initial={{ rotate: -90, opacity: 0, scale: 0.6 }} animate={{ rotate: 0, opacity: 1, scale: 1 }} exit={{ rotate: 90, opacity: 0, scale: 0.6 }} transition={{ duration: BASE }}>
        {theme === "dark" ? <Moon size={17} /> : <Sun size={17} />}
      </motion.span>
    </AnimatePresence>
  </button>;
}

function UserMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const { preference, setPreference } = useThemePreference();
  const id = useId();
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event) => { if (!ref.current?.contains(event.target)) setOpen(false); };
    // Escape closes it; if focus was inside the menu it goes back to the button that opened it.
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      if (ref.current?.contains(document.activeElement)) ref.current.querySelector(":scope > button[aria-expanded]")?.focus();
      setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);
  const initial = initialsOf(user?.name);
  return <div className="hub-user" ref={ref}>
    <AnimatePresence>
      {open && <motion.div id={id} className="hub-user__menu" initial={{ opacity: 0, y: 6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 4, scale: 0.98 }} transition={{ duration: FAST }}>
        <p className="hub-user__email">{user?.email || user?.username}</p>
        <div className="hub-segment" role="radiogroup" aria-label="Theme">
          {themeOptions.map(({ value, label, icon: Icon }) => <button key={value} type="button" role="radio" aria-checked={preference === value} onClick={(event) => { const box = event.currentTarget.getBoundingClientRect(); setPreference(value, { x: box.left + box.width / 2, y: box.top + box.height / 2 }); }}>
            {preference === value && <motion.span layoutId="hub-theme-pill" className="hub-segment__pill" transition={{ type: "spring", stiffness: 600, damping: 42 }} />}
            <Icon size={14} aria-hidden="true" /><span>{label}</span>
          </button>)}
        </div>
        <button type="button" className="hub-user__logout" onClick={onLogout}><LogOut size={15} aria-hidden="true" />Log out</button>
      </motion.div>}
    </AnimatePresence>
    <button type="button" className="hub-user__button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((value) => !value)}>
      <span className="hub-avatar" aria-hidden="true">{initial}</span>
      <span className="hub-user__name"><strong>{user?.name || "Glow Ventures"}</strong><span>{roleLabel(user)}</span></span>
    </button>
  </div>;
}

/** The tab names the page first, like the module frames ("SMM Support · Glow Hub"). */
function tabTitle(crumbs, user) {
  const area = ["admin", "employee"].includes(user?.role) ? "Glow Hub" : "Glow Ventures";
  const parts = crumbs.filter((crumb) => crumb !== "Glow Hub").reverse();
  return [...parts, area].join(" · ");
}

const roleLabel = (user) => (user?.isOwner ? "Owner" : user?.role === "admin" ? "Admin" : user?.role === "employee" ? "Staff" : "Client");

const trimSlash = (path) => path.replace(/\/+$/, "") || "/";
const under = (to, path) => path === to || path.startsWith(`${to}/`);
/** The screen of `item.also` (not in the sidebar, but part of this item) that holds the address. */
const aliasOf = (item, pathname) => item.also?.find((extra) => under(extra.to, trimSlash(pathname)));
const matches = (item, pathname) => {
  if (item.external) return false;
  const path = trimSlash(pathname);
  return (item.end ? path === item.to : under(item.to, path)) || Boolean(aliasOf(item, path));
};

/** "Group / Page" for the top bar, from the deepest nav item (or screen it holds) that matches the address. */
function findCrumbs(sections, pathname) {
  const path = trimSlash(pathname);
  let best = null;
  const consider = (to, label, group) => { if (!best || to.length > best.to.length) best = { to, label, group }; };
  const visit = (items, group) => items.forEach((item) => {
    if (item.items) return visit(item.items, item);
    if (item.menu) return visit(item.menu, group);
    if (item.external) return;
    if (under(item.to, path)) consider(item.to, item.label, group);
    const extra = aliasOf(item, path);
    if (extra) consider(extra.to, extra.label, group);
  });
  sections.forEach((section) => visit(section.items));
  if (!best) return ["Glow Hub"];
  return best.group ? [best.group.label, best.label] : [best.label];
}

/** Where the logo goes: the first plain link (Home or Dashboard). */
function homeOf(sections) {
  for (const section of sections) for (const item of section.items) if (!item.items && !item.external) return item.to;
  return "/";
}

/** Whether the address is exactly a page tab, or a top-bar link with no tabs of its own (Home). */
function isTabPage(sections, group, pathname) {
  const path = trimSlash(pathname);
  if (group) return group.items.some((item) => !item.external && trimSlash(item.to) === path);
  return sections.some((section) => !section.menu && section.items.some((item) => !item.items && !item.external && trimSlash(item.to) === path));
}

/** The module group holding the current page, when it has pages to switch between. */
function currentGroup(sections, pathname) {
  for (const section of sections) for (const item of section.items) {
    if (item.items && item.items.some((child) => matches(child, pathname))) return item;
  }
  return null;
}

/** Of several matching tabs (Overview at /admin and Orders at /admin/orders), the most specific one. */
function bestMatch(items, pathname) {
  const path = trimSlash(pathname);
  let best = null;
  for (const item of items) {
    if (!matches(item, pathname)) continue;
    const length = (aliasOf(item, path)?.to || item.to).length;
    if (!best || length > best.length) best = { item, length };
  }
  return best?.item || null;
}
