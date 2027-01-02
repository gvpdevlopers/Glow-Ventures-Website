import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, ExternalLink } from "lucide-react";
import { FAST } from "../../utils/motion";
import { bestMatch, currentGroup, entriesOf } from "./navMatch";

/*
 * The one header row: module switcher, then the current module's pages, with the ones that do not
 * fit moved into More. Everything comes from the same `sections` the drawer uses.
 */

// Headings in the switcher. A module not named here is listed without one.
const MODULE_GROUPS = [
  ["Workspace", ["Home", "Tasks"]],
  ["Marketing & Operations", ["Content", "SMM Support", "ETF", "Rankings", "CTR Monitor"]],
  ["Business Management", ["Cash Book", "HR"]],
  ["Administration", ["Admin"]],
];

const targetOf = (entry) => (entry.items ? entry.items[0].to : entry.to);


/** The entry (module or plain link) that holds the address. */
function currentEntry(sections, pathname) {
  const group = currentGroup(sections, pathname);
  if (group) return group;
  return bestMatch(entriesOf(sections).filter((entry) => !entry.items), pathname);
}

/** Closes on outside press, Escape (focus back on the opener) and navigation. */
function usePopover(pathname, align = "start") {
  const [box, setBox] = useState(null);
  const open = box !== null;
  const setOpen = (value) => { if (!value) setBox(null); };
  const button = useRef(null);
  const panel = useRef(null);
  const [openedAt, setOpenedAt] = useState(pathname);
  if (open && openedAt !== pathname) { setOpen(false); setOpenedAt(pathname); }
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event) => { if (!panel.current?.contains(event.target) && !button.current?.contains(event.target)) setOpen(false); };
    const onKey = (event) => {
      if (event.key === "Escape") { event.preventDefault(); setOpen(false); button.current?.focus(); return; }
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      const links = [...(panel.current?.querySelectorAll("a") || [])];
      if (!links.length) return;
      event.preventDefault();
      const at = links.indexOf(document.activeElement);
      links[at < 0 ? 0 : (at + (event.key === "ArrowDown" ? 1 : -1) + links.length) % links.length].focus();
    };
    const onResize = () => setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); window.removeEventListener("resize", onResize); };
  }, [open]);
  const toggle = (event) => {
    setOpenedAt(pathname);
    const byKey = event.detail === 0;
    if (open) { setBox(null); return; }
    // Under the button, kept inside the window.
    const rect = button.current.getBoundingClientRect();
    const width = Math.min(288, window.innerWidth - 16);
    const left = align === "end" ? rect.right - width : rect.left;
    setBox({ top: rect.bottom + 6, left: Math.max(8, Math.min(left, window.innerWidth - width - 8)), width });
    // From the keyboard, focus moves to the current item (or the first) once the panel is there.
    if (byKey) requestAnimationFrame(() => (panel.current?.querySelector("[aria-current]") || panel.current?.querySelector("a"))?.focus());
  };
  return { open, box, toggle, button, panel };
}

export function ModuleSwitcher({ sections }) {
  const { pathname } = useLocation();
  const entries = entriesOf(sections);
  const current = currentEntry(sections, pathname);
  const id = useId();
  const { open, box, toggle, button, panel } = usePopover(pathname);
  // With a mouse the menu opens on hover, closing shortly after the pointer leaves (the delay lets
  // it cross the gap to the menu). A click right after a hover-open keeps it open, not toggled shut.
  const closeTimer = useRef(null);
  const hoverOpened = useRef(false);
  useEffect(() => () => clearTimeout(closeTimer.current), []);
  const onEnter = (event) => {
    if (event.pointerType !== "mouse") return;
    clearTimeout(closeTimer.current);
    if (!open) { hoverOpened.current = true; toggle({ detail: 1 }); }
  };
  const onLeave = (event) => {
    if (event.pointerType !== "mouse" || !open) return;
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => { hoverOpened.current = false; toggle({ detail: 1 }); }, 200);
  };
  const onClick = (event) => {
    if (hoverOpened.current && open) { hoverOpened.current = false; return; }
    hoverOpened.current = false; toggle(event);
  };
  const label = current?.label || entries[0]?.label || "Home";
  const Icon = current?.icon;
  if (entries.length < 2) return <span className="hub-switch hub-switch--single">{label}</span>;
  const named = new Set(MODULE_GROUPS.flatMap(([, labels]) => labels));
  const groups = [
    ...MODULE_GROUPS.map(([heading, labels]) => [heading, entries.filter((entry) => labels.includes(entry.label))]),
    [null, entries.filter((entry) => !named.has(entry.label))],
  ].filter(([, list]) => list.length);
  return <div className="hub-switch-wrap" onPointerEnter={onEnter} onPointerLeave={onLeave}>
    <button ref={button} type="button" className="hub-switch" aria-expanded={open} aria-controls={id} onClick={onClick}>
      {Icon && <Icon size={16} strokeWidth={1.75} aria-hidden="true" className="hub-switch__icon" />}
      <span className="hub-switch__label">{label}</span>
      <span className="sr-only">, switch module</span>
      <ChevronDown size={15} aria-hidden="true" className="hub-switch__chevron" />
    </button>
    <AnimatePresence>
      {open && box && <motion.div ref={panel} id={id} className="hub-pop hub-pop--modules" style={box}
        initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: FAST }}>
        <nav aria-label="Modules">
          {groups.map(([heading, list]) => <div key={heading || "more"} className="hub-pop__group">
            {heading && groups.length > 1 && <p className="hub-pop__heading">{heading}</p>}
            <ul>{list.map((entry) => {
              const ItemIcon = entry.icon;
              const here = entry === current;
              if (entry.external) return <li key={entry.to}><a href={entry.to} className="hub-pop__item" target="_blank" rel="noopener noreferrer">
                {ItemIcon && <ItemIcon size={16} strokeWidth={1.75} aria-hidden="true" />}<span>{entry.label}</span><ExternalLink size={13} aria-hidden="true" className="hub-pop__end" /></a></li>;
              return <li key={entry.label}><Link to={targetOf(entry)} className="hub-pop__item" aria-current={here ? "true" : undefined}>
                {ItemIcon && <ItemIcon size={16} strokeWidth={1.75} aria-hidden="true" />}<span>{entry.label}</span>
                {here && <Check size={15} aria-hidden="true" className="hub-pop__end" />}
              </Link></li>;
            })}</ul>
          </div>)}
        </nav>
      </motion.div>}
    </AnimatePresence>
  </div>;
}

const flat = (items) => items.flatMap((item) => (item.menu ? item.menu : [item]));

export function ContextNav({ label, items }) {
  const { pathname } = useLocation();
  const wrap = useRef(null);
  const measure = useRef(null);
  const [fit, setFit] = useState(items.length);
  const current = bestMatch(items.filter((item) => !item.external), pathname);
  // Fit as many links as the row has room for; the rest go into More. Measured from a hidden copy
  // of the row, before paint, so nothing jumps.
  useLayoutEffect(() => {
    const row = wrap.current;
    const ruler = measure.current;
    if (!row || !ruler) return undefined;
    const compute = () => {
      const room = row.clientWidth;
      const widths = [...ruler.querySelectorAll("[data-w]")].map((node) => node.getBoundingClientRect().width);
      const more = ruler.querySelector("[data-more]")?.getBoundingClientRect().width || 96;
      const total = widths.reduce((sum, width) => sum + width, 0);
      let count = items.length;
      if (total > room) {
        count = 0;
        let used = more;
        for (const width of widths) { if (used + width > room) break; used += width; count += 1; }
      }
      setFit((was) => (was === count ? was : count));
    };
    compute();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(compute) : null;
    observer?.observe(row);
    return () => observer?.disconnect();
  }, [items]);
  const shown = items.slice(0, fit);
  const rest = items.slice(fit);
  return <nav className="hub-context" aria-label={label} ref={wrap}>
    <ul className="hub-context__ruler" ref={measure} aria-hidden="true">
      {items.map((item) => <li key={item.to || item.label} data-w=""><span className="hub-context__link">{item.label}{item.menu && <ChevronDown size={14} />}</span></li>)}
      <li data-more=""><span className="hub-context__link">{current?.label || "More"}<ChevronDown size={14} /></span></li>
    </ul>
    <ul className="hub-context__row">
      {shown.map((item) => <li key={item.to || item.label}><ContextLink item={item} current={item === current} /></li>)}
      {rest.length > 0 && <li><MoreMenu items={rest} current={rest.includes(current) ? current : null} all={fit === 0} /></li>}
    </ul>
  </nav>;
}

function ContextLink({ item, current }) {
  if (item.external) return <a href={item.to} className="hub-context__link" target="_blank" rel="noopener noreferrer">{item.label}<ExternalLink size={13} aria-hidden="true" /></a>;
  if (item.menu) return <PagesMenu item={item} current={current} />;
  return <Link to={item.to} className="hub-context__link" aria-current={current ? "page" : undefined}>{item.label}</Link>;
}

/** A link that holds several pages (CTR's Analytics, Accounts): one button listing them. */
function PagesMenu({ item, current }) {
  const { pathname } = useLocation();
  const { open, box, toggle, button, panel } = usePopover(pathname);
  const id = useId();
  const child = current ? bestMatch(item.menu, pathname) : null;
  return <>
    <button ref={button} type="button" className="hub-context__link" data-current={current || undefined} aria-expanded={open} aria-controls={id} onClick={toggle}>
      {item.label}{child && <span className="sr-only">: {child.label}, current</span>}<ChevronDown size={14} aria-hidden="true" className="hub-context__chevron" />
    </button>
    <Popover open={open} id={id} panel={panel} box={box} label={`${item.label} pages`}>
      {item.menu.map((entry) => <li key={entry.to}><Link to={entry.to} className="hub-pop__item" aria-current={entry === child ? "page" : undefined}>{entry.label}</Link></li>)}
    </Popover>
  </>;
}

/** The pages that did not fit. Named after the current page when it is one of them. */
function MoreMenu({ items, current, all }) {
  const { pathname } = useLocation();
  const { open, box, toggle, button, panel } = usePopover(pathname, all ? "start" : "end");
  const id = useId();
  const here = bestMatch(flat(items).filter((item) => !item.external), pathname);
  const text = current ? (current.menu ? here?.label || current.label : current.label) : all ? "Pages" : "More";
  return <>
    <button ref={button} type="button" className="hub-context__link" data-current={current ? true : undefined} aria-expanded={open} aria-controls={id} onClick={toggle}>
      {text}{current && <span className="sr-only">, current page. More pages</span>}<ChevronDown size={14} aria-hidden="true" className="hub-context__chevron" />
    </button>
    <Popover open={open} id={id} panel={panel} box={box} label={all ? "Pages" : "More pages"}>
      {items.map((item) => item.menu
        ? <li key={item.to || item.label} className="hub-pop__sub"><p className="hub-pop__heading">{item.label}</p><ul>{item.menu.map((entry) => <li key={entry.to}><Link to={entry.to} className="hub-pop__item" aria-current={entry === here ? "page" : undefined}>{entry.label}</Link></li>)}</ul></li>
        : item.external
          ? <li key={item.to}><a href={item.to} className="hub-pop__item" target="_blank" rel="noopener noreferrer"><span>{item.label}</span><ExternalLink size={13} aria-hidden="true" className="hub-pop__end" /></a></li>
          : <li key={item.to}><Link to={item.to} className="hub-pop__item" aria-current={item === here ? "page" : undefined}>{item.label}</Link></li>)}
    </Popover>
  </>;
}

function Popover({ open, id, panel, box, label, children }) {
  return <AnimatePresence>
    {open && <motion.div ref={panel} id={id} className="hub-pop" style={box}
      initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: FAST }}>
      <ul aria-label={label}>{children}</ul>
    </motion.div>}
  </AnimatePresence>;
}
