import { useEffect, useId, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronRight, ClipboardList, House, ListChecks, LogOut, Menu, Monitor, Moon, Plus, Search, Sun, X } from "lucide-react";
import CommandPalette from "./CommandPalette";
import ShortcutsHelp from "./ShortcutsHelp";
import NotificationBell from "./NotificationBell";
import { shortcutKeys, shortcutLabel } from "./shortcut";
import useHubKeyboard from "./useHubKeyboard";
import { useDashboardTheme, useThemePreference } from "../../theme/hubTheme";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import "../../styles/hub-theme.css";
import "../../styles/hub-shell.css";

/**
 * The frame around every signed-in screen: sidebar, top bar and page area.
 *
 * `sections` is a list of { label?, items } where an item is either a link
 * ({ to, label, icon, end?, external? }) or a module group ({ label, icon, items }).
 * Only the group holding the current page starts open, so the sidebar stays short.
 */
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

  return (
    <div className={`dashboard-ui hub-shell${frameModal ? " hub-shell--frame-modal" : ""}${tabs ? " hub-shell--tabs" : ""}`}>
      <a className="hub-skip" href="#hub-main">Skip to content</a>
      <Sidebar sections={sections} user={user} onLogout={onLogout} open={drawer} onClose={() => setDrawer(false)} />
      <AnimatePresence>
        {drawer && <motion.button key="scrim" type="button" aria-label="Close menu" className="hub-scrim"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}
          onClick={() => setDrawer(false)} />}
      </AnimatePresence>
      <div className="hub-body">
        <header className="hub-topbar">
          <button type="button" className="hub-icon-button hub-only-mobile hub-menu-button" aria-label="Open menu" aria-expanded={drawer} onClick={() => setDrawer(true)}><Menu size={18} /></button>
          <nav aria-label="You are here" className="hub-crumbs">
            {crumbs.map((crumb, index) => <span key={crumb} className={index === crumbs.length - 1 ? "is-current" : undefined}>{crumb}</span>)}
          </nav>
          <button type="button" className="hub-jump" onClick={() => setPalette(true)} aria-haspopup="dialog" aria-keyshortcuts={shortcutKeys}>
            <Search size={15} aria-hidden="true" /><span className="hub-jump__text">Go to…</span><kbd>{shortcutLabel}</kbd>
          </button>
          {["admin", "employee", "client"].includes(user?.role) && <NotificationBell user={user} />}
          <ThemeToggle />
        </header>
        <CommandPalette sections={sections} user={user} open={palette} onOpenChange={setPalette} />
        <ShortcutsHelp open={keysHelp} onClose={() => setKeysHelp(false)} />
        <main id="hub-main" tabIndex={-1} className="hub-main">
          {/* A module keeps one key across its pages, so its frame is not reloaded on every click. */}
          <div key={pathname.startsWith("/m/") ? pathname.split("/").slice(0, 3).join("/") : pathname} className="hub-enter"><Outlet /></div>
        </main>
        {tabs && <PhoneTabs tabs={tabs} menuOpen={drawer} onSearch={() => setPalette(true)} onMenu={() => setDrawer(true)} />}
      </div>
    </div>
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

function Sidebar({ sections, user, onLogout, open, onClose }) {
  return (
    <aside className="hub-sidebar" data-open={open || undefined} aria-label="Main">
      <div className="hub-sidebar__brand">
        <img src="/Logo.png" alt="Glow Ventures" className="hub-logo" width="132" height="34" />
        <button type="button" className="hub-icon-button hub-only-mobile" aria-label="Close menu" onClick={onClose}><X size={18} /></button>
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
        transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}>
        {group.items.map((item) => <li key={item.to}><NavItem item={item} nested /></li>)}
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
      <motion.span key={theme} className="hub-theme-toggle__icon" initial={{ rotate: -90, opacity: 0, scale: 0.6 }} animate={{ rotate: 0, opacity: 1, scale: 1 }} exit={{ rotate: 90, opacity: 0, scale: 0.6 }} transition={{ duration: 0.18 }}>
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
    const onKey = (event) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);
  const initial = user?.name?.trim()?.charAt(0)?.toUpperCase() || "G";
  return <div className="hub-user" ref={ref}>
    <AnimatePresence>
      {open && <motion.div id={id} className="hub-user__menu" initial={{ opacity: 0, y: 6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 4, scale: 0.98 }} transition={{ duration: 0.14 }}>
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

/** The tab names the page first, like the module frames ("Relay Desk · Glow Hub"). */
function tabTitle(crumbs, user) {
  const area = ["admin", "employee"].includes(user?.role) ? "Glow Hub" : "Glow Ventures";
  const parts = crumbs.filter((crumb) => crumb !== "Glow Hub").reverse();
  return [...parts, area].join(" · ");
}

const roleLabel = (user) => (user?.isOwner ? "Owner" : user?.role === "admin" ? "Admin" : user?.role === "employee" ? "Team" : "Client");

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
    if (item.external) return;
    if (under(item.to, path)) consider(item.to, item.label, group);
    const extra = aliasOf(item, path);
    if (extra) consider(extra.to, extra.label, group);
  });
  sections.forEach((section) => visit(section.items));
  if (!best) return ["Glow Hub"];
  return best.group ? [best.group.label, best.label] : [best.label];
}
