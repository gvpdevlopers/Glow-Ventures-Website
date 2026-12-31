import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Clock3 } from "lucide-react";
import API from "../../services/api";
import useVerificationRun from "../../hooks/useVerificationRun";
import { Metrics, Notice } from "../../components/ui";
import { MonitorFilters, ResultBadge, RetryButton, RunPanel, TableHead, VerifyActions, VerifyDialog } from "../../components/Monitor";
import PlatformAnalytics from "../../components/Analytics";
import "./QuoraCTR.css";
import { errorText, formatDateTime, todayIST, verifyBlock } from "../../utils/format";
import { SkeletonTableRows } from "../../../../../components/dash/Skeleton";

const labels = { done: "Done", partial: "Partial", not_done: "Not done", pending: "Pending", unavailable: "Unavailable", suspicious: "Needs review" };
const filters = [["all", "All results"], ["done", "Done"], ["partial", "Partial"], ["not_done", "Not done"], ["pending", "Pending"], ["unavailable", "Unavailable"], ["setup", "Missing URL or baseline"], ["scraper", "Scraper issues"], ["suspicious", "Needs review"]];
const issueType = (row) => (/baseline|profile url/i.test(row.error || "") ? "setup" : row.status === "unavailable" ? "scraper" : "other");
function guidance(row) {
  if (issueType(row) === "setup") return "Check the profile URL and capture its baseline before verification.";
  if (row.status === "unavailable") return "Review the profile and retry eligible checks after the 15-minute cooldown.";
  return null;
}
function Evidence({ row, name, value, validTill }) {
  const known = row.evidence && typeof row.evidence[name] === "boolean";
  const state = known ? (row.evidence[name] ? "Detected" : "Not detected") : row.status === "unavailable" ? "Unavailable" : row.status === "pending" ? "Awaiting check" : "Evidence unavailable";
  return <div className="quora-evidence"><span className={known && row.evidence[name] ? "evidence-positive" : "evidence-muted"}>{state}</span>{value != null && <small>Change: {value}</small>}{known && row.evidence[name] && validTill && <small>Valid until {formatDateTime(validTill)} IST</small>}</div>;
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
  const request = useRef(0);
  const fetchResults = useCallback(async () => {
    const current = ++request.current;
    setLoading(true); setLoadError("");
    try {
      const { data } = await API.get("/admin/quora/dashboard", { params: { date } });
      if (current === request.current) setRows(data.rows || []);
    } catch (error) {
      if (current === request.current) { setRows([]); setLoadError(errorText(error, "Unable to load Quora results. Please try again.")); }
    } finally {
      if (current === request.current) setLoading(false);
    }
  }, [date]);
  const { run, error: runError, starting, start, refresh } = useVerificationRun("/admin/quora/verification-status", "/admin/verify-now", fetchResults);
  useEffect(() => { fetchResults(); }, [fetchResults]);
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => (!q || `${row.userId} ${row.profile} ${row.ctrDoneBy}`.toLowerCase().includes(q)) && (filter === "all" || (filter === "setup" ? issueType(row) === "setup" : filter === "scraper" ? issueType(row) === "scraper" : row.status === filter)))
      .sort((a, b) => String(a.userId).localeCompare(String(b.userId), undefined, { numeric: true }) || String(a.profile).localeCompare(String(b.profile), undefined, { numeric: true }));
  }, [rows, search, filter]);
  const counts = useMemo(() => shown.reduce((all, row) => ({ ...all, [row.status]: (all[row.status] || 0) + 1 }), {}), [shown]);
  const block = starting ? "Starting verification…" : verifyBlock(run, runError);

  return <div className="v2-page ctr-page quora-monitor">
    {confirming && <VerifyDialog platform="Quora" busy={starting} onClose={() => setConfirming(false)} onConfirm={async () => { await start(); setConfirming(false); }} />}
    <h1 className="sr-only">Quora CTR</h1>
    <PlatformAnalytics platform="quora" unit="profiles" description="Each marked profile is checked against its baseline: following and answers in 24 hours, questions in 15 days."
      actions={<VerifyActions loading={loading} onRefresh={() => { fetchResults(); refresh(); }} onVerify={() => setConfirming(true)} block={block} />} />
    {loadError && <Notice onRetry={fetchResults}>{loadError}</Notice>}
    {runError && <Notice onRetry={refresh}>{runError}</Notice>}
    <RunPanel run={run} />
    <Metrics compact label="Results in this view" loading={loading} items={[
      { label: "Marked profiles", value: shown.length },
      { label: "Done", value: counts.done, tone: "good" },
      { label: "Partial", value: counts.partial, tone: "warning" },
      { label: "Not done", value: counts.not_done, tone: "bad" },
      { label: "Pending", value: counts.pending, tone: "info" },
      { label: "Unavailable", value: counts.unavailable },
      ...(counts.suspicious ? [{ label: "Needs review", value: counts.suspicious, tone: "warning" }] : []),
    ]} />
    <MonitorFilters search={search} onSearch={setSearch} searchLabel="Search user ID or team member" filter={filter} onFilter={setFilter} options={filters} date={date} onDate={setDate} today={today} />
    <TableHead title="Profile results" shown={shown.length} total={rows.length} date={date} loading={loading}>
      {date === today && counts.unavailable > 0 && <RetryButton onClick={() => setConfirming(true)} disabled={Boolean(block)} />}
    </TableHead>
    <div className="ctr-results" role="region" tabIndex={0} aria-label="Quora profile results; scroll to see more">
      <table>
        <thead><tr><th scope="col">User / profile</th><th scope="col">Result</th><th scope="col">Following · 24h</th><th scope="col">Answers · 24h</th><th scope="col">Questions · 15d</th><th scope="col">Marked by</th><th scope="col">Marked at · IST</th><th scope="col">Verified at · IST</th></tr></thead>
        <tbody>
          {loading ? <SkeletonTableRows rows={6} columns={8} label="Loading results" />
            : !shown.length ? <tr><td colSpan="8" className="ctr-empty">{rows.length ? "No results match these filters." : date === today ? "No Quora profile has been marked today yet." : "No Quora profiles were marked on this day."}</td></tr>
            : shown.map((row) => <tr key={row._id}>
              <td><strong>{row.userId}</strong><span className="ctr-muted">{row.profile || "Legacy result"}</span></td>
              <td><ResultBadge status={row.status} labels={labels} />{row.met != null && <span className="ctr-muted">{row.met} of 3 requirements met</span>}{row.error && <span className={row.status === "pending" ? "ctr-muted" : "ctr-result-error"}>{row.error}</span>}{guidance(row) && <span className="ctr-muted">{guidance(row)}</span>}{row.attemptedAt && <span className="ctr-muted">Attempted {formatDateTime(row.attemptedAt)} IST</span>}</td>
              <td><Evidence row={row} name="following" value={row.following} validTill={row.activityMeta?.followingValidTill} /></td>
              <td><Evidence row={row} name="answers" value={row.answers} validTill={row.activityMeta?.answersValidTill} /></td>
              <td><Evidence row={row} name="questions" value={row.questions} validTill={row.activityMeta?.questionsValidTill} /></td>
              <td>{row.ctrDoneBy || "—"}</td>
              <td className="ctr-num">{formatDateTime(row.markedAt)}</td>
              <td className="ctr-num">{formatDateTime(row.verifiedAt)}</td>
            </tr>)}
        </tbody>
      </table>
    </div>
    <p className="ctr-footnote"><Clock3 size={15} aria-hidden="true" /> Activity is inferred from changes in public counts between snapshots. Validity periods begin when changes are observed, not necessarily when activity occurred.</p>
  </div>;
}
