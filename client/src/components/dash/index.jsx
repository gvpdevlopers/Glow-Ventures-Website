import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { animate, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, ArrowUpRight, Loader2, RefreshCw, X } from "lucide-react";
import Modal from "../Modal";
import { shortcutModifier } from "../shell/shortcut";
import "./dash.css";

// The few building blocks every dashboard page shares. The top bar already names the
// module and page, so a page header is a title, at most one line under it, and actions.

export function PageHeader({ title, description, actions, children }) {
  return <header className="dash-header">
    <div className="dash-header__text">
      <h1>{title}</h1>
      {description && <p>{description}</p>}
      {children}
    </div>
    {actions && <div className="dash-header__actions">{actions}</div>}
  </header>;
}

/** A row of key numbers in one strip: label above, number below. Pass `to` to make one a link. */
export function Stats({ items, loading = false, facts = false }) {
  return <dl className={facts ? "dash-stats dash-stats--facts" : "dash-stats"} style={{ "--cols": items.length }}>
    {items.map((item) => {
      // A link tile stays a valid list item: the link sits on the label and its ::after covers the tile.
      const body = <>
        <dt>{item.to ? <Link to={item.to} className="dash-stats__cover">{item.label}</Link> : item.label}</dt>
        <dd>{loading ? <span className="hub-skeleton dash-stats__skeleton" role="img" aria-label="Loading" /> : <AnimatedValue value={item.value} />}</dd>
        {item.hint && !loading && <dd className="dash-stats__hint" data-tone={item.tone}>{item.hint}</dd>}
      </>;
      return item.to
        ? <div key={item.label} className="dash-stats__item dash-stats__item--link">{body}<ArrowUpRight size={15} className="dash-stats__go" aria-hidden="true" /></div>
        : <div key={item.label} className="dash-stats__item">{body}</div>;
    })}
  </dl>;
}

const reduceMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const formatCount = (value) => Math.round(value).toLocaleString("en-IN");

/** A number that counts from its old value to a new one (after a refresh). The first render shows it as is. */
export function AnimatedValue({ value }) {
  const ref = useRef(null);
  const previous = useRef(value);
  useEffect(() => {
    const from = previous.current;
    previous.current = value;
    if (typeof value !== "number" || typeof from !== "number" || from === value || reduceMotion()) return undefined;
    const controls = animate(from, value, {
      duration: Math.min(0.9, 0.35 + Math.abs(value - from) / 400),
      ease: [0.2, 0, 0, 1],
      onUpdate: (current) => { if (ref.current) ref.current.textContent = formatCount(current); },
    });
    return () => controls.stop();
  }, [value]);
  return <span ref={ref}>{typeof value === "number" ? formatCount(value) : value}</span>;
}

export function SectionHeader({ title, to, linkLabel = "View all", actions }) {
  return <div className="dash-section-header">
    <h2>{title}</h2>
    {to && <Link to={to} className="dash-link">{linkLabel}<ArrowRight size={14} aria-hidden="true" /></Link>}
    {actions}
  </div>;
}

export function EmptyState({ title, description, action, icon: Icon }) {
  return <div className="dash-empty">
    {Icon && <Icon size={20} strokeWidth={1.75} aria-hidden="true" />}
    <p className="dash-empty__title">{title}</p>
    {description && <p className="dash-empty__text">{description}</p>}
    {action && <div className="dash-empty__action">{action}</div>}
  </div>;
}

/** Placeholder rows while a list loads. */
export function SkeletonRows({ rows = 5, label = "Loading" }) {
  return <div className="dash-skeleton-rows" role="status" aria-label={label}>
    {Array.from({ length: rows }, (_, index) => <div key={index} className="dash-skeleton-row">
      <span className="hub-skeleton" style={{ width: "22%" }} />
      <span className="hub-skeleton" style={{ width: `${30 + ((index * 17) % 25)}%` }} />
      <span className="hub-skeleton" style={{ width: "12%", marginLeft: "auto" }} />
    </div>)}
  </div>;
}

/** A bordered surface for tables and lists. */
export function Panel({ children, className = "", ...rest }) {
  return <div className={`dash-panel ${className}`} {...rest}>{children}</div>;
}

function updatedLabel(at, now) {
  const minutes = Math.floor((now - at) / 60000);
  if (minutes < 1) return "Updated just now";
  if (minutes < 60) return `Updated ${minutes} min ago`;
  return `Updated at ${new Date(at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }).toLowerCase()}`;
}

/**
 * Keeps a page's data fresh on its own and says when it last updated.
 * With `auto`, it calls `onClick` when you come back to the tab and every minute while the tab is
 * visible, never while a dialog is open. Pass `auto={false}` where the page already refreshes itself.
 * Clicking the line refreshes now. `onClick` must refresh quietly (keep the data on screen).
 */
export function RefreshButton({ onClick, busy = false, auto = true }) {
  const [updatedAt, setUpdatedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  // When a refresh finishes, that moment becomes "Updated just now".
  useEffect(() => {
    if (busy) return undefined;
    const timer = setTimeout(() => { const time = Date.now(); setUpdatedAt(time); setNow(time); }, 0);
    return () => clearTimeout(timer);
  }, [busy]);
  const latest = useRef({ onClick, busy, updatedAt });
  useEffect(() => { latest.current = { onClick, busy, updatedAt }; });
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 30000);
    if (!auto) return () => clearInterval(tick);
    const refresh = (minAge) => {
      const { onClick: run, busy: running, updatedAt: at } = latest.current;
      if (running || document.visibilityState !== "visible" || document.querySelector("dialog[open]")) return;
      if (Date.now() - at < minAge) return;
      setUpdatedAt(Date.now());
      run?.();
    };
    const onReturn = () => refresh(20000);
    const every = setInterval(() => refresh(55000), 60000);
    window.addEventListener("focus", onReturn);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      clearInterval(tick); clearInterval(every);
      window.removeEventListener("focus", onReturn);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, [auto]);
  return <button type="button" onClick={() => { const time = Date.now(); setUpdatedAt(time); setNow(time); onClick?.(); }} disabled={busy} className="dash-updated" data-state={busy ? "busy" : undefined}
    aria-busy={busy || undefined} title="Refresh now">
    <RefreshCw size={13} className="dash-updated__icon" aria-hidden="true" />
    <span aria-live="polite">{busy ? "Updating…" : updatedLabel(updatedAt, now)}</span>
  </button>;
}

/**
 * The bar that rises into view when a page has unsaved edits: one place to save or discard them.
 * Inside a <form> the Save button submits it; outside one, pass `onSave`.
 */
export function SaveBar({ dirty, saving, onDiscard, onSave, label, saveLabel = "Save changes" }) {
  const shown = dirty || saving;
  return <div className="dash-savebar" data-visible={shown || undefined} aria-hidden={!shown}>
    <p className="text-sm font-medium text-zinc-900" role="status">{saving ? "Saving…" : shown ? (label || "Unsaved changes") : ""}</p>
    <div className="flex gap-2">
      <button type="button" className="dashboard-action dashboard-action--secondary" disabled={saving} tabIndex={dirty ? undefined : -1} onClick={onDiscard}>Discard</button>
      <button type={onSave ? "button" : "submit"} onClick={onSave} className="dashboard-action dashboard-action--primary" disabled={saving || !dirty} tabIndex={dirty ? undefined : -1}>
        {saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}{saving ? "Saving" : saveLabel}
      </button>
    </div>
  </div>;
}

/**
 * A panel that slides in from the right for creating or editing one item without leaving its list.
 * Built on Modal, so focus stays inside, Escape and the backdrop close it, and the page behind does not scroll.
 * Put `data-modal-initial-focus` on the first field; `footer` holds the actions and stays in view.
 */
export function SidePanel({ open, title, description, onClose, busy = false, footer, size = "md", children }) {
  const id = useId();
  return <Modal open={open} busy={busy} onClose={onClose} titleId={`${id}-title`} descriptionId={description ? `${id}-description` : undefined} className={`dash-sheet dash-sheet--${size}`}>
    <div className="dash-sheet__head">
      <div className="min-w-0">
        <h2 id={`${id}-title`}>{title}</h2>
        {description && <p id={`${id}-description`}>{description}</p>}
      </div>
      <button type="button" className="dash-sheet__close" aria-label="Close" disabled={busy} onClick={onClose}><X size={18} aria-hidden="true" /></button>
    </div>
    <div className="dash-sheet__body">{children}</div>
    {footer && <div className="dash-sheet__foot">
      <span className="dash-sheet__hint" aria-hidden="true"><kbd>{shortcutModifier}</kbd><kbd>↵</kbd></span>
      {footer}
    </div>}
  </Modal>;
}

/** Two to four mutually exclusive views, with a pill that slides to the chosen one. */
export function Segmented({ label, value, options, onChange }) {
  const id = useId();
  return <div role="group" aria-label={label} className="dash-segmented">
    {options.map((option) => <button key={String(option.value)} type="button" aria-pressed={value === option.value} onClick={() => onChange(option.value)}>
      {value === option.value && <motion.span layoutId={`seg-${id}`} className="dash-segmented__pill" transition={{ type: "spring", stiffness: 600, damping: 42 }} />}
      {option.label}
    </button>)}
  </div>;
}

/** "← Orders" above a detail page's title. */
export function BackLink({ to, children }) {
  return <Link to={to} className="dash-back"><ArrowLeft size={15} aria-hidden="true" />{children}</Link>;
}

/** A titled block on a detail page: plain heading, optional one-line note and actions. */
export function Section({ title, note, actions, children, className = "", ...rest }) {
  return <section className={`dash-section ${className}`} {...rest}>
    {(title || actions) && <div className="dash-section__head">
      <div className="min-w-0 flex-1">{title && <h2>{title}</h2>}{note && <p>{note}</p>}</div>
      {actions}
    </div>}
    {children}
  </section>;
}
