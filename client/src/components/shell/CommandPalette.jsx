import { Fragment, useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FAST } from "../../utils/motion";
import { ClipboardList, CornerDownLeft, Keyboard, Loader2, Monitor, Moon, Package, Plus, Search, Sun, UserRound } from "lucide-react";
import { setThemePreference } from "../../theme/hubTheme";
import api from "../../services/api";


/** Every page in the sidebar, flattened, then the actions this person can take, then the theme switches. */
function buildEntries(sections, user) {
  const entries = [];
  const visit = (items, group) => items.forEach((item) => {
    if (item.items) return visit(item.items, item.label);
    if (item.menu) return visit(item.menu, group);
    entries.push({ id: `go:${item.to}`, label: item.label, hint: group, icon: item.icon, to: item.to, external: item.external });
  });
  sections.forEach((section) => visit(section.items, section.label));
  // Actions only where the person already has the page they live on.
  const has = (path) => entries.some((entry) => entry.to === path || entry.to?.startsWith(`${path}/`));
  const tasksLevel = user?.hub?.modules?.find((module) => module.key === "tasks")?.level;
  const actions = [
    has("/admin/services") && { id: "do:new-service", label: "New service", keywords: "create add", to: "/admin/services/new" },
    has("/admin/users") && { id: "do:new-user", label: "Add person", keywords: "create add user account people staff client", to: "/admin/users/new" },
    has("/m/tasks") && (user?.role === "admin" || (tasksLevel && tasksLevel !== "view")) && { id: "do:new-task", label: "Add a task", keywords: "create new todo", to: "/m/tasks/board?new=1" },
  ].filter(Boolean).map((action) => ({ ...action, hint: "Action", icon: Plus }));
  entries.push(...actions, { id: "do:shortcuts", label: "Keyboard shortcuts", keywords: "keys help hotkeys", hint: "Action", icon: Keyboard, event: "glow:help" });
  entries.push(
    { id: "theme:light", label: "Light theme", hint: "Appearance", icon: Sun, theme: "light" },
    { id: "theme:dark", label: "Dark theme", hint: "Appearance", icon: Moon, theme: "dark" },
    { id: "theme:system", label: "Match system theme", hint: "Appearance", icon: Monitor, theme: "system" },
  );
  return entries;
}

const matchesQuery = (entry, words) => {
  const text = `${entry.label} ${entry.hint || ""} ${entry.keywords || ""}`.toLowerCase();
  return words.every((word) => text.includes(word));
};

const STATUS_WORDS = { pending: "Pending", processing: "Processing", in_progress: "In progress", on_hold: "On hold", completed: "Completed", delivered: "Delivered", cancelled: "Cancelled", rejected: "Rejected" };
const ROLE_WORDS = { admin: "Admin", employee: "Staff", client: "Client" };

/** Records from the server for what has been typed, as palette entries grouped by kind. */
function recordEntries(found) {
  if (!found) return [];
  return [
    ...found.orders.map((order) => ({ id: `order:${order.id}`, group: "Orders", icon: ClipboardList, to: order.to,
      label: [order.number, order.client].filter(Boolean).join(" · "), hint: [order.service, STATUS_WORDS[order.status]].filter(Boolean).join(" · ") })),
    ...found.people.map((person) => ({ id: `person:${person.id}`, group: "People", icon: UserRound, to: person.to,
      label: person.name, hint: [ROLE_WORDS[person.role], person.email].filter(Boolean).join(" · ") })),
    ...found.services.map((service) => ({ id: `service:${service.id}`, group: "Services", icon: Package, to: service.to,
      label: service.name, hint: service.active ? service.category : "Hidden from clients" })),
  ];
}

/**
 * Quick jump: ⌘K (Ctrl K elsewhere) or the top-bar button opens a search over every page
 * in the sidebar. Arrow keys move, Enter goes, Escape closes and focus returns.
 */
export default function CommandPalette({ sections, user, open, onOpenChange }) {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const listId = useId();
  const inputRef = useRef(null);
  const returnFocus = useRef(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const entries = useMemo(() => buildEntries(sections, user), [sections, user]);
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const pageResults = words.length ? entries.filter((entry) => matchesQuery(entry, words)) : entries;

  // Records (orders, people, services) from two typed characters on, after a short pause.
  const term = query.trim();
  const [found, setFound] = useState({ term: "", data: null, error: false });
  const searching = term.length >= 2 && found.term !== term;
  useEffect(() => {
    if (!open || term.length < 2) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get("/hub/search", { params: { q: term }, signal: controller.signal });
        setFound({ term, data, error: false });
      } catch (error) {
        if (error?.name !== "CanceledError" && error?.code !== "ERR_CANCELED") setFound({ term, data: null, error: true });
      }
    }, 180);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [open, term]);
  const records = term.length >= 2 && found.term === term ? recordEntries(found.data) : [];
  const results = [...pageResults.map((entry) => ({ ...entry, group: entry.hint === "Action" ? "Actions" : entry.hint === "Appearance" ? "Appearance" : "Pages" })), ...records];
  const current = Math.min(active, Math.max(results.length - 1, 0));

  useEffect(() => {
    const onKey = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(!open);
      }
    };
    // Module frames forward the shortcut as a message from the hub's own origin.
    const onMessage = (event) => {
      if (event.origin === window.location.origin && event.data?.type === "glow:jump") onOpenChange(true);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("message", onMessage);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("message", onMessage); };
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return undefined;
    returnFocus.current = document.activeElement;
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => { cancelAnimationFrame(frame); returnFocus.current?.focus?.(); };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    document.getElementById(`${listId}-${current}`)?.scrollIntoView({ block: "nearest" });
  }, [open, current, listId]);

  const close = () => { onOpenChange(false); setQuery(""); setActive(0); };
  const choose = (entry) => {
    if (!entry) return;
    close();
    if (entry.event) window.dispatchEvent(new Event(entry.event));
    else if (entry.theme) setThemePreference(entry.theme);
    else if (entry.external) window.open(entry.to, "_blank", "noopener,noreferrer");
    else navigate(entry.to);
  };
  const onKeyDown = (event) => {
    if (event.key === "ArrowDown") { event.preventDefault(); setActive((current + 1) % Math.max(results.length, 1)); }
    else if (event.key === "ArrowUp") { event.preventDefault(); setActive((current - 1 + results.length) % Math.max(results.length, 1)); }
    else if (event.key === "Enter") { event.preventDefault(); choose(results[current]); }
    else if (event.key === "Escape") { event.preventDefault(); close(); }
  };
  // The palette is modal: Escape closes it wherever focus sits inside, and Tab stays on the search box.
  const onPanelKeyDown = (event) => {
    if (event.target === inputRef.current) return;
    if (event.key === "Escape") { event.preventDefault(); close(); }
    else if (event.key === "Tab") { event.preventDefault(); inputRef.current?.focus(); }
  };

  return <AnimatePresence>
    {open && <motion.div key="palette" className="hub-palette" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0 : 0.14 }} onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
      <motion.div role="dialog" aria-modal="true" aria-label="Go to" className="hub-palette__panel" onKeyDown={onPanelKeyDown}
        initial={reduce ? false : { opacity: 0, scale: 0.98, y: -6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: -6 }}
        transition={{ duration: reduce ? 0 : FAST, ease: [0.2, 0, 0, 1] }}>
        <div className="hub-palette__search">
          <Search size={16} aria-hidden="true" />
          <input ref={inputRef} value={query} onChange={(event) => { setQuery(event.target.value); setActive(0); }} onKeyDown={(event) => { if (event.key === "Tab") event.preventDefault(); else onKeyDown(event); }}
            placeholder="Search pages, orders, people…" aria-label="Search pages, orders and people" role="combobox" aria-expanded="true" aria-controls={listId}
            aria-activedescendant={results.length ? `${listId}-${current}` : undefined} autoComplete="off" spellCheck="false" />
          {searching ? <Loader2 size={15} className="hub-palette__spin" aria-hidden="true" /> : null}<kbd>Esc</kbd>
        </div>
        <ul id={listId} role="listbox" className="hub-palette__list" tabIndex={-1}>
          {results.map((entry, index) => {
            const Icon = entry.icon;
            // A small heading before each group, once something has been typed.
            const heading = words.length > 0 && entry.group !== results[index - 1]?.group
              ? <li role="presentation" className="hub-palette__group">{entry.group}</li> : null;
            return <Fragment key={entry.id}>{heading}<li id={`${listId}-${index}`} role="option" aria-selected={index === current}
              className="hub-palette__item" onMouseMove={() => index !== current && setActive(index)} onClick={() => choose(entry)}>
              {Icon ? <Icon size={16} aria-hidden="true" /> : <span className="hub-palette__dot" aria-hidden="true" />}
              <span className="hub-palette__label">{entry.label}</span>
              {entry.hint && <span className="hub-palette__hint">{entry.hint}</span>}
              {index === current && <CornerDownLeft size={14} aria-hidden="true" className="hub-palette__enter" />}
            </li></Fragment>;
          })}
          {!results.length && !searching && <li className="hub-palette__empty" role="presentation">Nothing matches “{term}”.{found.error ? " Record search isn't working right now." : ""}</li>}
          {!results.length && searching && <li className="hub-palette__empty" role="presentation">Searching…</li>}
        </ul>
      </motion.div>
    </motion.div>}
  </AnimatePresence>;
}
