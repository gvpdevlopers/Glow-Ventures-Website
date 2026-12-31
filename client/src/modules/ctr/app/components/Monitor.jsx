// Shared pieces of the three CTR monitors (Instagram, Reddit, Quora): the header,
// the run panel, the "Verify now" dialog, the filter bar and result badges.
import { useEffect, useRef } from "react";
import { CalendarDays, RefreshCw, Search, ShieldCheck, X } from "lucide-react";
import DateField from "../../../../components/dash/DateField";
import StatusSelect from "./StatusSelect";
import { PageHead, RefreshButton } from "./ui";
import { dayLabel, formatDateTime } from "../utils/format";
import { SkeletonLine } from "../../../../components/dash/Skeleton";

const OPERATIONS = { baseline: "Baseline capture", archive: "Account management", claim_undo: "Claim undo" };
const SOURCES = { scheduled: "Scheduled run", manual: "Manual run", recovery: "Recovery run" };

export function MonitorHeader({ title, description, loading, onRefresh, onVerify, block }) {
  return <PageHead title={title} description={description}>
    <RefreshButton onClick={onRefresh} busy={loading} />
    <button type="button" className="ctr-btn ctr-btn-primary" onClick={onVerify} disabled={Boolean(block)} title={block || undefined} aria-describedby={block ? "ctr-verify-block" : undefined}>
      <ShieldCheck size={15} aria-hidden="true" /> Verify now
    </button>
    {block && <span id="ctr-verify-block" className="sr-only">{block}</span>}
  </PageHead>;
}

/** Refresh and "Verify now" for the head row of an analytics screen. */
export function VerifyActions({ loading, onRefresh, onVerify, block }) {
  return <>
    <RefreshButton onClick={onRefresh} busy={loading} />
    <button type="button" className="v2-btn v2-btn--primary" onClick={onVerify} disabled={Boolean(block)} title={block || undefined} aria-describedby={block ? "ctr-verify-block" : undefined}>
      <ShieldCheck size={16} aria-hidden="true" /> Verify now
    </button>
    {block && <span id="ctr-verify-block" className="sr-only">{block}</span>}
  </>;
}

export function RunPanel({ run }) {
  const operation = OPERATIONS[run.operation] || "Verification";
  const text = run.status === "running" ? `${operation} is running`
    : run.status === "completed" ? `Last ${operation.toLowerCase()} completed`
    : run.status === "failed" ? `Last ${operation.toLowerCase()} failed`
    : run.status === "loading" ? "Checking run status"
    : "No run yet";
  return <section className="ctr-run-panel" aria-label="Verification run">
    <div><span className={`ctr-run-indicator${["running", "failed", "completed"].includes(run.status) ? ` ${run.status}` : ""}`} aria-hidden="true" /><strong>{text}</strong>{run.source && <span>{SOURCES[run.source] || "Run"}</span>}</div>
    {(run.startedAt || run.finishedAt) && <p>Started {formatDateTime(run.startedAt)} · Finished {formatDateTime(run.finishedAt)} IST{run.error ? ` · ${run.error}` : ""}</p>}
    {run.setup && <p role="note"><strong>{run.setup}</strong></p>}
    <p>Runs by itself every day at 11:00 PM IST. Verify now checks today's marks that are still pending and retries unavailable ones after 15 minutes; finished checks are not repeated.</p>
  </section>;
}

export function VerifyDialog({ platform, busy, onClose, onConfirm, paid = true }) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} className="reset-dialog" aria-labelledby="ctr-verify-title" onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
    <div className="reset-dialog-header"><span className="reset-dialog-icon"><ShieldCheck size={20} aria-hidden="true" /></span><button type="button" className="icon-button" onClick={onClose} disabled={busy} aria-label="Close"><X size={18} /></button></div>
    <h2 id="ctr-verify-title">Run {platform} verification now?</h2>
    <p>This checks today's pending marks and retries unavailable results after the 15-minute cooldown. Finished checks are skipped.{paid && " Each profile check is a paid Apify run."}</p>
    <p className="ctr-dialog-note">Only one {platform} run can happen at a time.</p>
    <div className="reset-dialog-actions"><button type="button" onClick={onClose} disabled={busy}>Cancel</button><button type="submit" onClick={onConfirm} disabled={busy}>{busy ? "Starting…" : "Start verification"}</button></div>
  </dialog>;
}

/** Search, result filter and day picker. options: [[value, label], ...] */
export function MonitorFilters({ search, onSearch, searchLabel, filter, onFilter, options, date, onDate, today }) {
  return <section className="ctr-filter-bar" aria-label="Filter results">
    <label className="ctr-search"><Search size={16} aria-hidden="true" /><span className="sr-only">{searchLabel}</span><input value={search} onChange={(event) => onSearch(event.target.value)} placeholder={searchLabel} /></label>
    <StatusSelect aria-label="Filter by result" value={filter} onChange={(event) => onFilter(event.target.value)}>{options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</StatusSelect>
    <label className="ctr-date"><CalendarDays size={16} aria-hidden="true" /><span className="sr-only">Day</span><DateField aria-label="Day" value={date} max={today} onChange={(event) => { if (event.target.value) onDate(event.target.value); }} /></label>
    {date !== today && <button type="button" className="ctr-btn" onClick={() => onDate(today)}>Today</button>}
  </section>;
}

export function TableHead({ title, shown, total, date, loading, children }) {
  return <div className="ctr-table-head">
    <div><h2>{title}</h2><p>{loading ? <SkeletonLine label="Loading results" width="10rem" /> : `${shown} of ${total} · ${dayLabel(date)}`}</p></div>
    {children}
  </div>;
}

export function ResultBadge({ status, labels }) {
  return <span className={`ctr-result ctr-result-${status}`}>{labels[status] || String(status || "").replaceAll("_", " ")}</span>;
}

export function RetryButton({ onClick, disabled }) {
  return <button type="button" className="ctr-btn" onClick={onClick} disabled={disabled}><RefreshCw size={15} aria-hidden="true" /> Retry unavailable checks</button>;
}
