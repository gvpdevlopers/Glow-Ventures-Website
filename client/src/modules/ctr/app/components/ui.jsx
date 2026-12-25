// Small shared pieces for the CTR screens, so every page has the same header,
// tiles and notices. Styles: ../ui.css. Dates and other helpers: ../utils/format.js.
import { AlertCircle, CheckCircle2, Download, RefreshCw } from "lucide-react";
import { PLATFORM_NAMES } from "../utils/format";
import useUpdated from "../../../../hooks/useUpdated";

export function PageHead({ kicker, title, description, children }) {
  return <header className="ctr-page-head">
    <div className="ctr-page-title">
      {kicker && <p className="ctr-kicker">{kicker}</p>}
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </div>
    {children && <div className="ctr-page-actions">{children}</div>}
  </header>;
}

// The hub's "Updated …" line. CTR's reloads swap the table for "Loading…", so it refreshes on a click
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
  const Icon = tone === "success" ? CheckCircle2 : AlertCircle;
  return <div className={`ctr-notice ctr-notice-${tone}`} role={tone === "error" ? "alert" : "status"}>
    <Icon size={16} aria-hidden="true" />
    <span>{children}</span>
    {onRetry && <button type="button" onClick={onRetry}>{retryLabel}</button>}
  </div>;
}

/** A row of number tiles. items: [{ label, value, tone?: "good"|"warning"|"bad"|"info", hint? }] */
export function Metrics({ items, loading = false, label, compact = false }) {
  return <dl className={`ctr-metrics${compact ? " ctr-metrics-compact" : ""}`} aria-label={label}>
    {items.map((item) => <div key={item.label} className={`ctr-metric${item.tone ? ` ctr-metric-${item.tone}` : ""}`}>
      <dt>{item.tone && <span className="ctr-metric-dot" aria-hidden="true" />}{item.label}</dt>
      <dd>{loading ? "—" : item.value ?? 0}</dd>
      {item.hint && <dd className="ctr-metric-hint">{item.hint}</dd>}
    </div>)}
  </dl>;
}

export function PlatformBadge({ platform }) {
  return <span className={`ctr-platform ctr-platform-${platform}`}>{PLATFORM_NAMES[platform] || platform}</span>;
}
