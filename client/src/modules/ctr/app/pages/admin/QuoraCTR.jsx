import DateField from "../../../../../components/dash/DateField";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, CalendarDays, Clock3, RefreshCw, Search, ShieldCheck, X } from "lucide-react";
import StatusSelect from "../../components/StatusSelect";
import API from "../../services/api";
import useVerificationRun from "../../hooks/useVerificationRun";
import "./QuoraCTR.css";

const labels = { done: "Done", partial: "Partial", not_done: "Not done", pending: "Pending", unavailable: "Unavailable", suspicious: "Needs review" };
const summaries = [["total", "Profile results"], ["done", "Done"], ["partial", "Partial"], ["not_done", "Not done"], ["pending", "Pending"], ["unavailable", "Unavailable"], ["suspicious", "Needs review"]];
const todayIST = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const timestamp = value => value && Number.isFinite(new Date(value).getTime()) ? new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "—";
const issueType = row => /baseline|profile url/i.test(row.error || "") ? "setup" : row.status === "unavailable" ? "scraper" : "other";
function guidance(row) {
  if (issueType(row) === "setup") return "Check the profile URL and capture its baseline before verification.";
  if (row.status === "unavailable") return "Review the profile and retry eligible checks after the 15-minute cooldown.";
  return null;
}
function Evidence({ row, name, value, validTill }) {
  const known = row.evidence && typeof row.evidence[name] === "boolean";
  const state = known ? (row.evidence[name] ? "Detected" : "Not detected") : row.status === "unavailable" ? "Unavailable" : row.status === "pending" ? "Awaiting check" : "Evidence unavailable";
  return <div className="quora-evidence"><span className={known && row.evidence[name] ? "evidence-positive" : "evidence-muted"}>{state}</span>{value != null && <small>Change: {value}</small>}{known && row.evidence[name] && validTill && <small>Valid until {timestamp(validTill)} IST</small>}</div>;
}
function VerifyDialog({ onClose, onConfirm, busy }) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} className="reset-dialog quora-verify-dialog" onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
    <div className="reset-dialog-header"><span className="reset-dialog-icon"><ShieldCheck size={20} /></span><button type="button" className="icon-button" onClick={onClose} disabled={busy} aria-label="Close"><X size={18} /></button></div>
    <h2>Run Quora verification?</h2><p>This checks today's eligible claims and retries unavailable results after the cooldown. Completed checks are skipped. Apify runs may incur charges.</p>
    <p>Only one Quora verification or baseline operation can run at a time.</p>
    <div className="reset-dialog-actions"><button type="button" onClick={onClose} disabled={busy}>Cancel</button><button type="button" onClick={onConfirm} disabled={busy}>{busy ? "Starting..." : "Start verification"}</button></div>
  </dialog>;
}
export default function QuoraCTR() {
  const today = todayIST();
  const [date, setDate] = useState(today);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [confirming, setConfirming] = useState(false);
  const requestId = useRef(0);
  const fetchResults = useCallback(async () => {
    const currentRequest = ++requestId.current;
    try { setLoading(true); setLoadError(""); const { data } = await API.get("/admin/quora/dashboard", { params: { date } }); if (currentRequest === requestId.current) setRows(data.rows || []); }
    catch (error) { if (currentRequest === requestId.current) { setRows([]); setLoadError(error.response?.data?.message || "Unable to load Quora results. Please try again."); } }
    finally { if (currentRequest === requestId.current) setLoading(false); }
  }, [date]);
  const { run, error: runError, starting, start, refresh } = useVerificationRun("/admin/quora/verification-status", "/admin/verify-now", fetchResults);
  useEffect(() => { fetchResults(); }, [fetchResults]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(row => (!q || `${row.userId} ${row.profile} ${row.ctrDoneBy}`.toLowerCase().includes(q)) && (filter === "all" || (filter === "setup" ? issueType(row) === "setup" : filter === "scraper" ? issueType(row) === "scraper" : row.status === filter)))
      .sort((a, b) => String(a.userId).localeCompare(String(b.userId), undefined, { numeric: true }) || String(a.profile).localeCompare(String(b.profile), undefined, { numeric: true }));
  }, [rows, search, filter]);
  const counts = useMemo(() => { const result = { total: filtered.length }; for (const row of filtered) result[row.status] = (result[row.status] || 0) + 1; return result; }, [filtered]);
  const runBusy = starting || ["running", "loading"].includes(run.status) || !!runError;
  const current = date === today;
  const operation = run.operation === "baseline" ? "Baseline capture" : run.operation === "archive" ? "Account management" : run.operation === "claim_undo" ? "Claim undo" : "Verification";
  const runText = run.status === "running" ? `${operation} is running` : run.status === "completed" ? `Last ${operation.toLowerCase()} completed` : run.status === "failed" ? `Last ${operation.toLowerCase()} failed` : run.status === "loading" ? "Checking run status" : "No run recorded yet";
  return <div className="quora-monitor">
    {confirming && <VerifyDialog busy={starting} onClose={() => setConfirming(false)} onConfirm={async () => { await start(); setConfirming(false); }} />}
    <header className="quora-monitor-header"><div><p className="quora-monitor-kicker">VERIFICATION / QUORA</p><h1>Quora CTR Monitor</h1><p>Review each profile's activity and verification result.</p></div><div className="quora-monitor-actions"><button type="button" className="quora-secondary" onClick={fetchResults} disabled={loading}><RefreshCw size={16} /> Refresh</button><button type="button" className="quora-primary" onClick={() => setConfirming(true)} disabled={runBusy}><ShieldCheck size={16} /> Verify now</button></div></header>
    {(loadError || runError) && <div role="alert" className="quora-monitor-error"><AlertCircle size={17} /> {loadError || runError} <button type="button" onClick={loadError ? fetchResults : refresh}>Retry</button></div>}
    <section className="quora-run-panel" aria-label="Verification run status"><div><span className={`quora-run-indicator ${run.status === "running" ? "running" : ""}`} /><strong>{runText}</strong><span>{run.source ? `${({ scheduled: "Scheduled", manual: "Manual", recovery: "Recovery" })[run.source] || "Unknown source"} run` : "Run source unavailable"}</span></div><p>Started: {timestamp(run.startedAt)} · Finished: {timestamp(run.finishedAt)} IST {run.error && ` · ${run.error}`}</p><p>Scheduled daily at 11:00 PM IST. Verification checks today's eligible claims; successful checks are not repeated.</p></section>
    <div className="quora-summary" aria-label="Results in current view">{summaries.filter(([key]) => key !== "suspicious" || counts.suspicious).map(([key, label]) => <div className={`quora-summary-card summary-${key}`} key={key}><span>{label}</span><strong>{loading ? "—" : counts[key] || 0}</strong></div>)}</div>
    <section className="quora-filter-bar" aria-label="Filter verification results"><label className="quora-search"><Search size={16} /><span className="sr-only">Search user ID, profile or employee</span><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search user ID or employee" /></label><StatusSelect aria-label="Filter results" value={filter} onChange={e => setFilter(e.target.value)}><option value="all">All results</option><option value="done">Done</option><option value="partial">Partial</option><option value="not_done">Not done</option><option value="pending">Pending</option><option value="unavailable">Unavailable</option><option value="setup">Missing URL or baseline</option><option value="scraper">Scraper issues</option><option value="suspicious">Needs review</option></StatusSelect><label className="quora-date"><CalendarDays size={16} /><span className="sr-only">Results date</span><DateField aria-label="Results date" value={date} max={today} onChange={e => { if (e.target.value) setDate(e.target.value); }} /></label>{!current && <button type="button" className="quora-secondary" onClick={() => setDate(today)}>Today</button>}</section>
    <div className="quora-table-heading"><div><h2>Profile results</h2><p>{loading ? "Loading results..." : `${filtered.length} of ${rows.length} profile results · ${date}`}</p></div>{current && counts.unavailable > 0 && <button type="button" className="quora-secondary" disabled={runBusy} onClick={() => setConfirming(true)}><RefreshCw size={15} /> Retry eligible checks</button>}</div>
    <div className="quora-results-scroll" role="region" tabIndex={0} aria-label="Quora profile results; scroll to see more"><table><thead><tr><th>User / profile</th><th>Result</th><th>Following · 24h</th><th>Answers · 24h</th><th>Questions · 15d</th><th>Marked by</th><th>Marked at · IST</th><th>Verified at · IST</th></tr></thead><tbody>
      {loading ? <tr><td colSpan="8" className="quora-empty">Loading results...</td></tr> : !filtered.length ? <tr><td colSpan="8" className="quora-empty">No profile results match this view.</td></tr> : filtered.map(row => <tr key={row._id}><td><strong>{row.userId}</strong><div className="quora-muted">{row.profile || "Legacy result"}</div></td><td><span className={`quora-result-badge result-${row.status}`}>{labels[row.status] || row.status}</span>{row.met != null && <div className="quora-muted">{row.met} of 3 requirements met</div>}{row.error && <div className="quora-result-error">{row.error}</div>}{guidance(row) && <div className="quora-muted">{guidance(row)}</div>}{row.attemptedAt && <div className="quora-muted">Attempted {timestamp(row.attemptedAt)} IST</div>}</td><td><Evidence row={row} name="following" value={row.following} validTill={row.activityMeta?.followingValidTill} /></td><td><Evidence row={row} name="answers" value={row.answers} validTill={row.activityMeta?.answersValidTill} /></td><td><Evidence row={row} name="questions" value={row.questions} validTill={row.activityMeta?.questionsValidTill} /></td><td>{row.ctrDoneBy || "—"}</td><td>{timestamp(row.markedAt)}</td><td>{timestamp(row.verifiedAt)}</td></tr>)}
    </tbody></table></div>
    <p className="quora-monitor-footnote"><Clock3 size={15} /> Activity is inferred from changes in public counts between snapshots. Validity periods begin when changes are observed, not necessarily when activity occurred.</p>
  </div>;
}
