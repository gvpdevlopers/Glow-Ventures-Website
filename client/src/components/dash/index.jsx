import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { animate, motion } from "framer-motion";
import { AlertCircle, ArrowLeft, ArrowRight, ArrowUpRight, Check, Loader2, RefreshCw, X } from "lucide-react";
import Modal from "../Modal";
import { shortcutModifier } from "../shell/shortcut";
import useUpdated from "../../hooks/useUpdated";
import useDragToClose from "../../hooks/useDragToClose";
import { openRecord } from "../../utils/viewTransition";
import { useOnTabPage } from "../shell/tabPage";
import "./dash.css";

// The few building blocks every dashboard page shares. The top bar already names the
// module and page, so a page header is a title, at most one line under it, and actions.

/** record: this page shows one record, and its title is where a row opened from a list lands. */
// On a page the tabs already name, the title is kept for screen readers only.
export function PageHeader({ title, description, actions, children, record = false }) {
  const hideTitle = useOnTabPage() && !record;
  if (hideTitle && !description && !actions && !children) return <h1 className="sr-only">{title}</h1>;
  return <header className={hideTitle ? "dash-header dash-header--untitled" : "dash-header"}>
    <div className="dash-header__text">
      <h1 className={hideTitle ? "sr-only" : undefined}>{record ? <span className="dash-header__record" data-record-target>{title}</span> : title}</h1>
      {description && <p>{description}</p>}
      {children}
    </div>
    {actions && <div className="dash-header__actions">{actions}</div>}
  </header>;
}

/** A row of key numbers in one strip: label above, number below. Pass `to` to make one a link. */
export function Stats({ items, loading = false, facts = false }) {
  // While loading, keep the line under each number too, so nothing moves when the data arrives.
  const hinted = items.some((item) => item.hint);
  return <dl className={facts ? "dash-stats dash-stats--facts" : "dash-stats"} style={{ "--cols": items.length }}>
    {items.map((item) => {
      // A link tile stays a valid list item: the link sits on the label and its ::after covers the tile.
      const body = <>
        <dt>{item.to ? <Link to={item.to} className="dash-stats__cover">{item.label}</Link> : item.label}</dt>
        <dd>{loading ? <span className="hub-skeleton dash-stats__skeleton" role="img" aria-label="Loading" /> : <AnimatedValue value={item.value} />}</dd>
        {loading ? hinted && <dd className="dash-stats__hint" aria-hidden="true"><span className="hub-skeleton dash-stats__hint-skeleton" /></dd>
          : item.hint && <dd className="dash-stats__hint" data-tone={item.tone}>{item.hint}</dd>}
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

/** Something failed to load. `page` makes it the whole page (with a heading); otherwise
 *  it is a banner above what did load. The reason comes from the server or the network. */
export function LoadProblem({ title, reason, onRetry, retrying = false, children, page = false }) {
  const Heading = page ? "h1" : "p";
  return <div className={page ? "dash-problem dash-problem--page" : "dash-problem"} role="alert">
    <AlertCircle size={page ? 22 : 18} strokeWidth={1.75} aria-hidden="true" className="dash-problem__icon" />
    <div className="dash-problem__copy">
      <Heading className="dash-problem__title">{title}</Heading>
      {reason && <p className="dash-problem__text">{reason}</p>}
    </div>
    {(onRetry || children) && <div className="dash-problem__actions">
      {onRetry && <button type="button" className="dashboard-action dashboard-action--secondary" onClick={() => onRetry()} disabled={retrying}>
        <RefreshCw size={15} aria-hidden="true" className={retrying ? "animate-spin" : undefined} />Try again
      </button>}
      {children}
    </div>}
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

/**
 * Keeps a page's data fresh on its own and says when it last updated.
 * With `auto`, it calls `onClick` when you come back to the tab and every minute while the tab is
 * visible, never while a dialog is open. Pass `auto={false}` where the page already refreshes itself
 * or where a refresh blanks the page. Clicking the line refreshes now.
 */
// failed: the page's data never loaded, so it says so instead of "Updated just now".
export function RefreshButton({ onClick, busy = false, auto = true, failed = false }) {
  const { label: updated, refresh } = useUpdated({ onRefresh: onClick, busy, auto });
  const label = failed && !busy ? "Couldn't update" : updated;
  // Only a refresh the person asked for is announced; the ticking "Updated 2 min ago" and auto-refreshes stay quiet.
  const [asked, setAsked] = useState(false);
  const spoken = !asked ? "" : busy ? "Updating…" : failed ? "Couldn't update" : "Updated";
  // aria-disabled, not disabled, so keyboard focus stays on the button while it works.
  // No aria-label: the name is the text on screen ("Updated …", and "Refresh" where it shows), so it always matches what people see and say.
  return <><button type="button" onClick={() => { if (busy) return; setAsked(true); refresh(); }} aria-disabled={busy || undefined} className="dash-updated" data-state={busy ? "busy" : undefined}
    aria-busy={busy || undefined} title="Refresh now">
    {/* In a page head this shows as a bordered "Refresh" button; elsewhere as the icon and "Updated …" line. */}
    <span className="dash-updated__when">{label}</span>{" "}
    <span className="dash-updated__do"><RefreshCw size={13} className="dash-updated__icon" aria-hidden="true" /><span className="dash-updated__do-text">Refresh</span></span>
  </button><span className="sr-only" role="status">{spoken}</span></>;
}

/**
 * The bar that rises into view when a page has unsaved edits: one place to save or discard them.
 * Inside a <form> the Save button submits it; outside one, pass `onSave`.
 */
export function SaveBar({ dirty, saving, onDiscard, onSave, label, saveLabel = "Save changes", result }) {
  // With `result` (from useSaveStatus) the bar stays a moment to say Saved, or says the save failed.
  const justSaved = !dirty && !saving && result?.state === "saved";
  const failed = dirty && !saving && result?.state === "failed";
  const shown = dirty || saving || justSaved;
  return <div className="dash-savebar" data-visible={shown || undefined} aria-hidden={!shown}>
    <p className="text-sm font-medium text-zinc-900" role="status">
      {saving ? "Saving…"
        : justSaved ? <span className="dash-savebar__saved"><Check size={15} aria-hidden="true" />{result.message || "Saved"}</span>
          : failed ? <span className="dash-savebar__failed">{result.message || "Couldn't save. Your changes are still here."}</span>
            : shown ? (label || "Unsaved changes") : ""}
    </p>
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
  const drag = useDragToClose(onClose, busy);
  return <Modal open={open} busy={busy} onClose={onClose} titleId={`${id}-title`} descriptionId={description ? `${id}-description` : undefined} className={`dash-sheet dash-sheet--${size}`}>
    {/* On phones this is a bottom sheet: the handle and the head drag it down to close. */}
    <div className="dash-sheet__top" {...drag}>
      <span className="dash-sheet__grab" aria-hidden="true" />
      <div className="dash-sheet__head">
        <div className="min-w-0">
          <h2 id={`${id}-title`}>{title}</h2>
          {description && <p id={`${id}-description`}>{description}</p>}
        </div>
        <button type="button" className="dash-sheet__close" aria-label="Close" disabled={busy} onClick={onClose}><X size={18} aria-hidden="true" /></button>
      </div>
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

export { ModuleMark, StatusDot, Sparkline, SparkLegend, HeroFigure, SegmentBar, InkBand, BandFiguresPlaceholder, CompactBand } from "./brand";
export { default as NeedsAttention } from "./NeedsAttention";
export { Skeleton, SkeletonLine, SkeletonText, SkeletonStats, SkeletonTable, SkeletonTableRows, SkeletonChart, SkeletonPanel, SkeletonPage, SkeletonShell } from "./Skeleton";

/** A link that opens a record: the row's title (the element marked data-record-title, else the link)
    moves into the record page's header. */
export function RecordLink({ to, title, onClick, ...rest }) {
  const navigate = useNavigate();
  return <Link to={to} onClick={(event) => { onClick?.(event); openRecord(event, navigate, to, title); }} {...rest} />;
}

/** A record page while it loads: its back link and header (with the title the row passed, when
    there is one) above placeholder rows, laid out like the loaded page. */
export function RecordLoading({ back, backLabel, width = "data", rows = 6 }) {
  const title = useLocation().state?.recordTitle;
  return <div className={`mx-auto w-full min-w-0 ${width === "read" ? "max-w-(--page-read)" : "max-w-(--page-data)"}`}>
    {back && <BackLink to={back}>{backLabel}</BackLink>}
    <PageHeader record title={title || <span className="hub-skeleton dash-header__skeleton" role="img" aria-label="Loading" />} />
    <SkeletonRows rows={rows} label="Loading" />
  </div>;
}

/**
 * Tabs for one page's sections. tabs: [{ key, label, count? }]. Arrow keys, Home and End move between
 * them; each panel takes tabPanelProps(id, key, value) so it is labelled by its tab.
 */
export function Tabs({ id, label, tabs, value, onChange }) {
  const listRef = useRef(null);
  const onKey = (event) => {
    const index = tabs.findIndex((tab) => tab.key === value);
    const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const target = tabs[(next + tabs.length) % tabs.length];
    onChange(target.key);
    requestAnimationFrame(() => listRef.current?.querySelector(`[data-tab="${target.key}"]`)?.focus());
  };
  return <div className="dash-tabs" role="tablist" aria-label={label} ref={listRef} onKeyDown={onKey}>
    {tabs.map((tab) => <button key={tab.key} type="button" role="tab" id={`${id}-tab-${tab.key}`} data-tab={tab.key}
      aria-selected={tab.key === value} aria-controls={`${id}-panel-${tab.key}`} tabIndex={tab.key === value ? 0 : -1}
      className="dash-tabs__tab" onClick={() => onChange(tab.key)}>
      {tab.label}{tab.count > 0 && <span className="dash-tabs__count">{tab.count}<span className="sr-only"> waiting</span></span>}
    </button>)}
  </div>;
}
