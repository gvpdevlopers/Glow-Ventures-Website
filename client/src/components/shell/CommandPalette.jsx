import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CornerDownLeft, Monitor, Moon, Search, Sun } from "lucide-react";
import { setThemePreference } from "../../theme/hubTheme";


/** Every page in the sidebar, flattened, plus the theme switches. */
function buildEntries(sections) {
  const entries = [];
  const visit = (items, group) => items.forEach((item) => {
    if (item.items) return visit(item.items, item.label);
    entries.push({ id: `go:${item.to}`, label: item.label, hint: group, icon: item.icon, to: item.to, external: item.external });
  });
  sections.forEach((section) => visit(section.items, section.label));
  entries.push(
    { id: "theme:light", label: "Light theme", hint: "Appearance", icon: Sun, theme: "light" },
    { id: "theme:dark", label: "Dark theme", hint: "Appearance", icon: Moon, theme: "dark" },
    { id: "theme:system", label: "Match system theme", hint: "Appearance", icon: Monitor, theme: "system" },
  );
  return entries;
}

const matchesQuery = (entry, words) => {
  const text = `${entry.label} ${entry.hint || ""}`.toLowerCase();
  return words.every((word) => text.includes(word));
};

/**
 * Quick jump: ⌘K (Ctrl K elsewhere) or the top-bar button opens a search over every page
 * in the sidebar. Arrow keys move, Enter goes, Escape closes and focus returns.
 */
export default function CommandPalette({ sections, open, onOpenChange }) {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const listId = useId();
  const inputRef = useRef(null);
  const returnFocus = useRef(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const entries = useMemo(() => buildEntries(sections), [sections]);
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const results = words.length ? entries.filter((entry) => matchesQuery(entry, words)) : entries;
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
    if (entry.theme) setThemePreference(entry.theme);
    else if (entry.external) window.open(entry.to, "_blank", "noopener,noreferrer");
    else navigate(entry.to);
  };
  const onKeyDown = (event) => {
    if (event.key === "ArrowDown") { event.preventDefault(); setActive((current + 1) % Math.max(results.length, 1)); }
    else if (event.key === "ArrowUp") { event.preventDefault(); setActive((current - 1 + results.length) % Math.max(results.length, 1)); }
    else if (event.key === "Enter") { event.preventDefault(); choose(results[current]); }
    else if (event.key === "Escape") { event.preventDefault(); close(); }
  };

  return <AnimatePresence>
    {open && <motion.div key="palette" className="hub-palette" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0 : 0.14 }} onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
      <motion.div role="dialog" aria-modal="true" aria-label="Go to" className="hub-palette__panel"
        initial={reduce ? false : { opacity: 0, scale: 0.98, y: -6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: -6 }}
        transition={{ duration: reduce ? 0 : 0.16, ease: [0.2, 0, 0, 1] }}>
        <div className="hub-palette__search">
          <Search size={16} aria-hidden="true" />
          <input ref={inputRef} value={query} onChange={(event) => { setQuery(event.target.value); setActive(0); }} onKeyDown={onKeyDown}
            placeholder="Go to a page…" aria-label="Go to a page" role="combobox" aria-expanded="true" aria-controls={listId}
            aria-activedescendant={results.length ? `${listId}-${current}` : undefined} autoComplete="off" spellCheck="false" />
          <kbd>Esc</kbd>
        </div>
        <ul id={listId} role="listbox" className="hub-palette__list">
          {results.map((entry, index) => {
            const Icon = entry.icon;
            return <li key={entry.id} id={`${listId}-${index}`} role="option" aria-selected={index === current}
              className="hub-palette__item" onMouseMove={() => index !== current && setActive(index)} onClick={() => choose(entry)}>
              {Icon ? <Icon size={16} aria-hidden="true" /> : <span className="hub-palette__dot" aria-hidden="true" />}
              <span className="hub-palette__label">{entry.label}</span>
              {entry.hint && <span className="hub-palette__hint">{entry.hint}</span>}
              {index === current && <CornerDownLeft size={14} aria-hidden="true" className="hub-palette__enter" />}
            </li>;
          })}
          {!results.length && <li className="hub-palette__empty" role="presentation">Nothing matches “{query.trim()}”.</li>}
        </ul>
      </motion.div>
    </motion.div>}
  </AnimatePresence>;
}
