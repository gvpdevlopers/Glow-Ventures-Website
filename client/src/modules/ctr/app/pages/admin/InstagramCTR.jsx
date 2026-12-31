import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Clock3 } from "lucide-react";
import API from "../../services/api";
import useVerificationRun from "../../hooks/useVerificationRun";
import { Metrics, Notice } from "../../components/ui";
import { MonitorFilters, ResultBadge, RetryButton, RunPanel, TableHead, VerifyActions, VerifyDialog } from "../../components/Monitor";
import PlatformAnalytics from "../../components/Analytics";
import { errorText, formatDateTime, todayIST, verifyBlock } from "../../utils/format";
import { SkeletonTableRows } from "../../../../../components/dash/Skeleton";

const labels = { done: "Done", suspicious: "Needs review", not_done: "Not done", pending: "Pending", unavailable: "Unavailable" };
const filters = [["all", "All results"], ["done", "Done"], ["suspicious", "Needs review"], ["not_done", "Not done"], ["pending", "Pending"], ["unavailable", "Unavailable"]];
const change = (value) => (value > 0 ? `+${value}` : String(value));

/** A count change, or why there is none yet. */
function Delta({ row, value }) {
  if (row.status === "pending") return <span className="ctr-muted">Awaiting check</span>;
  if (value == null) return <span className="ctr-muted">Not available</span>;
  return <span className="ctr-num">{change(value)}</span>;
}

export default function InstagramCTR() {
  const today = todayIST();
  const [date, setDate] = useState(today);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [confirming, setConfirming] = useState(false);
  const request = useRef(0);

  const fetchResults = useCallback(async () => {
    const current = ++request.current;
    setLoading(true); setLoadError("");
    try {
      const { data } = await API.get("/admin/instagram/dashboard", { params: { date } });
      if (current === request.current) setRows(data.rows || []);
    } catch (error) {
      if (current === request.current) { setRows([]); setLoadError(errorText(error, "Unable to load Instagram results. Please try again.")); }
    } finally {
      if (current === request.current) setLoading(false);
    }
  }, [date]);
  const { run, error: runError, starting, start, refresh } = useVerificationRun("/admin/instagram/verification-status", "/admin/instagram/verify-now", fetchResults);
  useEffect(() => { fetchResults(); }, [fetchResults]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => (!q || `${row.username} ${row.ctrDoneBy}`.toLowerCase().includes(q)) && (filter === "all" || row.status === filter));
  }, [rows, search, filter]);
  const counts = useMemo(() => shown.reduce((all, row) => ({ ...all, [row.status]: (all[row.status] || 0) + 1 }), {}), [shown]);
  const block = starting ? "Starting verification…" : verifyBlock(run, runError);

  return <div className="v2-page ctr-page">
    {confirming && <VerifyDialog platform="Instagram" busy={starting} onClose={() => setConfirming(false)} onConfirm={async () => { await start(); setConfirming(false); }} />}
    <h1 className="sr-only">Instagram CTR</h1>
    <PlatformAnalytics platform="instagram" unit="checks" description="Each marked account is checked against its public profile: new follows in 24 hours and posts in 15 days."
      actions={<VerifyActions loading={loading} onRefresh={() => { fetchResults(); refresh(); }} onVerify={() => setConfirming(true)} block={block} />} />
    {loadError && <Notice onRetry={fetchResults}>{loadError}</Notice>}
    {runError && <Notice onRetry={refresh}>{runError}</Notice>}
    <RunPanel run={run} />
    <Metrics compact label="Results in this view" loading={loading} items={[
      { label: "Marked accounts", value: shown.length },
      { label: "Done", value: counts.done, tone: "good" },
      { label: "Needs review", value: counts.suspicious, tone: "warning" },
      { label: "Not done", value: counts.not_done, tone: "bad" },
      { label: "Pending", value: counts.pending, tone: "info" },
      { label: "Unavailable", value: counts.unavailable },
    ]} />
    <MonitorFilters search={search} onSearch={setSearch} searchLabel="Search username or team member" filter={filter} onFilter={setFilter} options={filters} date={date} onDate={setDate} today={today} />
    <TableHead title="Account results" shown={shown.length} total={rows.length} date={date} loading={loading}>
      {date === today && counts.unavailable > 0 && <RetryButton onClick={() => setConfirming(true)} disabled={Boolean(block)} />}
    </TableHead>
    <div className="ctr-results" role="region" tabIndex={0} aria-label="Instagram results; scroll to see more">
      <table>
        <thead><tr><th scope="col">Account</th><th scope="col">Result</th><th scope="col">Following · 24h</th><th scope="col">Posts · 15d</th><th scope="col">Marked by</th><th scope="col">Marked at · IST</th><th scope="col">Verified at · IST</th></tr></thead>
        <tbody>
          {loading ? <SkeletonTableRows rows={6} columns={7} label="Loading results" />
            : !shown.length ? <tr><td colSpan="7" className="ctr-empty">{rows.length ? "No results match these filters." : date === today ? "No Instagram account has been marked today yet." : "No Instagram accounts were marked on this day."}</td></tr>
            : shown.map((row) => <tr key={row.accountId || row.username}>
              <td><strong>{row.username || "—"}</strong></td>
              <td><ResultBadge status={row.status} labels={labels} />{row.failureReasons?.filter(Boolean).map((reason) => <span key={reason} className={row.status === "pending" ? "ctr-muted" : "ctr-result-error"}>{reason}</span>)}</td>
              <td><Delta row={row} value={row.following} /></td>
              <td><Delta row={row} value={row.posts} /></td>
              <td>{row.ctrDoneBy || "—"}</td>
              <td className="ctr-num">{formatDateTime(row.markedAt)}</td>
              <td className="ctr-num">{formatDateTime(row.verifiedAt)}</td>
            </tr>)}
        </tbody>
      </table>
    </div>
    <p className="ctr-footnote"><Clock3 size={15} aria-hidden="true" /> Changes are worked out from public counts between snapshots, so they show what the profile shows, not exactly when the work happened.</p>
  </div>;
}
