import { useId } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, RefreshCw } from "lucide-react";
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
      const body = <>
        <dt>{item.label}</dt>
        <dd title={facts && typeof item.value === "string" ? item.value : undefined}>{loading ? <span className="hub-skeleton dash-stats__skeleton" aria-label="Loading" /> : item.value}</dd>
        {item.hint && !loading && <dd className="dash-stats__hint" data-tone={item.tone}>{item.hint}</dd>}
      </>;
      return item.to
        ? <Link key={item.label} to={item.to} className="dash-stats__item dash-stats__item--link">{body}</Link>
        : <div key={item.label} className="dash-stats__item">{body}</div>;
    })}
  </dl>;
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

/** Reload button for a page header. The icon turns while `busy`. */
export function RefreshButton({ onClick, busy = false, label = "Refresh" }) {
  return <button type="button" onClick={onClick} disabled={busy} className="dashboard-action dashboard-action--secondary" aria-busy={busy || undefined}>
    <RefreshCw size={15} aria-hidden="true" className={busy ? "animate-spin" : undefined} />{label}
  </button>;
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
