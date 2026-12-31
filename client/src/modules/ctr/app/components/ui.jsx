// Small shared pieces for the CTR screens, so every page has the same header,
// tiles and notices. Styles: ../ui.css. Dates and other helpers: ../utils/format.js.
import { AlertCircle, CheckCircle2, Download, RefreshCw } from "lucide-react";
import { PLATFORM_NAMES } from "../utils/format";
import useUpdated from "../../../../hooks/useUpdated";
import ModuleState from "../../../../components/dash/ModuleState";

// Every CTR screen is a hub page tab, and the tab already shows its name, so the
// title is kept for screen readers only.
export function PageHead({ kicker, title, description, children }) {
  return <header className="ctr-page-head ctr-page-head--untitled">
    <div className="ctr-page-title">
      {kicker && <p className="ctr-kicker">{kicker}</p>}
      <h1 className="sr-only">{title}</h1>
      {description && <p>{description}</p>}
    </div>
    {children && <div className="ctr-page-actions">{children}</div>}
  </header>;
}

// The hub's "Updated …" line. CTR's reloads swap the table for skeleton rows, so it refreshes on a click
// rather than on its own (see hooks/useUpdated.js).
export function RefreshButton({ onClick, busy = false }) {
  const { label, refresh } = useUpdated({ onRefresh: onClick, busy });
  return <button type="button" className="ctr-updated" onClick={refresh} disabled={busy} aria-busy={busy || undefined} title="Refresh now">
    <RefreshCw size={13} aria-hidden="true" className={busy ? "ctr-spin" : undefined} /><span aria-live="polite">{label}</span>
  </button>;
}

export function ExportButton({ onClick, busy = false, label = "Export CSV" }) {
  return <button type="button" className="ctr-btn" onClick={onClick} disabled={busy}>
    <Download size={15} aria-hidden="true" /> {busy ? "Preparing…" : label}
  </button>;
}

/** An inline message. Errors are announced at once; other tones politely. */
export function Notice({ tone = "error", children, onRetry, retryLabel = "Retry" }) {
  // A failed load with a retry: the hub's own "Couldn't load" state, in the same words as every module.
  if (tone === "error" && onRetry) {
    const text = typeof children === "string" ? children : "";
    const kind = /not set up/i.test(text) ? "setup" : /unavailable|network|reach|timed? ?out/i.test(text) ? "unavailable" : "error";
    const detail = text.replace(/\s*(Please )?try again\.?\s*$/i, "").trim() || undefined;
    return <ModuleState kind={kind} module="CTR Monitor" what="this page" detail={detail} onRetry={onRetry} compact />;
  }
  const Icon = tone === "success" ? CheckCircle2 : AlertCircle;
  return <div className={`ctr-notice ctr-notice-${tone}`} role={tone === "error" ? "alert" : "status"}>
    <Icon size={16} aria-hidden="true" />
    <span>{children}</span>
    {onRetry && <button type="button" onClick={onRetry}>{retryLabel}</button>}
  </div>;
}

/** A row of number tiles. items: [{ label, value, tone?: "good"|"warning"|"bad"|"info", hint? }] */
export function Metrics({ items, loading = false, label, compact = false }) {
  // The compact result strip drops zero figures (keeping the first), and hides itself when all are zero: the table says so.
  const shown = compact && !loading ? items.filter((item, index) => index === 0 || Number(item.value) > 0) : items;
  if (compact && !loading && !shown.some((item) => Number(item.value) > 0)) return null;
  return <dl className={`ctr-metrics${compact ? " ctr-metrics-compact" : ""}`} aria-label={label}>
    {shown.map((item) => <div key={item.label} className={`ctr-metric${item.tone ? ` ctr-metric-${item.tone}` : ""}`}>
      <dt>{item.tone && <span className="ctr-metric-dot" aria-hidden="true" />}{item.label}</dt>
      <dd>{loading ? "—" : item.value ?? 0}</dd>
      {item.hint && <dd className="ctr-metric-hint">{item.hint}</dd>}
    </div>)}
  </dl>;
}

export function PlatformBadge({ platform }) {
  return <span className={`ctr-platform ctr-platform-${platform}`}>{PLATFORM_NAMES[platform] || platform}</span>;
}
