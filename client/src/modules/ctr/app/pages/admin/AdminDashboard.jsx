// Overview for managers (Dec 2026 design): the period's verified checks, the weekly done rate per
// platform, each platform side by side, and what needs a look today. Every figure comes from the
// CTR data; one failed request leaves the rest of the page working.
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download } from "lucide-react";
import API from "../../services/api";
import { BHW_ENABLED, REDDIT_CTR_ENABLED } from "../../config/platforms";
import { countQuoraProfiles } from "../../utils/quoraProfiles";
import { Notice, RefreshButton } from "../../components/ui";
import StatusSelect from "../../components/StatusSelect";
import { Card, Kpis, PlatformMark, TrendChart } from "../../components/v2";
import { formatRate } from "../../utils/screens";
import { PLATFORM_NAMES, formatDateTime } from "../../utils/format";
import { RANGES, answered, countChange, doneRate, exportSummary, kpiHints, rateChange, sumCounts, useCtrSummary, weeks } from "../../utils/analytics";
import { SkeletonChart } from "../../../../../components/dash/Skeleton";

const PLATFORMS = ["instagram", "reddit", "quora", ...(BHW_ENABLED ? ["bhw"] : [])];
const CHECKED = ["instagram", ...(REDDIT_CTR_ENABLED ? ["reddit"] : []), "quora"];
const TONES = { instagram: "ink", reddit: "green", quora: "grey" };
const TODAY = { instagram: "/admin/instagram/dashboard", reddit: "/admin/reddit/ctr-status", quora: "/admin/quora/dashboard" };
const RUNS = { instagram: "/admin/instagram/verification-status", reddit: "/admin/reddit/verification-status", quora: "/admin/quora/verification-status" };
const PAGES = { instagram: "/admin/instagram-ctr", reddit: "/admin/reddit-ctr", quora: "/admin/quora-ctr" };
const list = (result) => (result?.status === "fulfilled" && Array.isArray(result.value?.data) ? result.value.data : null);
const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

function health(platform, accounts) {
  if (platform === "quora") return countQuoraProfiles(accounts);
  const counts = { total: accounts.length, working: 0, suspicious: 0, not_working: 0 };
  for (const account of accounts) if (Object.hasOwn(counts, account.status)) counts[account.status] += 1;
  return counts;
}

/** Today's problems, most serious first: runs that can't start or failed, then today's results, then accounts. */
function attention(today) {
  const rows = [];
  for (const key of CHECKED) {
    const run = today.runs[key];
    const name = PLATFORM_NAMES[key];
    if (run?.setup) rows.push({ key: `${key}-setup`, tone: "bad", issue: "Verification can't run", details: `${name}: ${run.setup}`, when: null, to: PAGES[key], action: `Open ${name} CTR` });
    else if (run?.status === "failed") rows.push({ key: `${key}-run`, tone: "bad", issue: "Verification run failed", details: `${name}: ${run.error || "the last run stopped before it finished."}`, when: run.finishedAt || run.startedAt, to: PAGES[key], action: "Retry" });
    const summary = today.results[key];
    if (summary?.unavailable) rows.push({ key: `${key}-unavailable`, tone: "warn", issue: "Checks unavailable", details: `${name}: ${plural(summary.unavailable, "check", "checks")} couldn't read the public profile today.`, when: "today", to: PAGES[key], action: "Retry checks" });
    const review = (summary?.suspicious || 0) + (summary?.partial || 0);
    if (review) rows.push({ key: `${key}-review`, tone: "warn", issue: "Needs review", details: `${name}: ${plural(review, "result", "results")} today need a manager to look.`, when: "today", to: PAGES[key], action: "Review" });
    if (summary?.not_done) rows.push({ key: `${key}-notdone`, tone: "neutral", issue: "Not done", details: `${name}: ${plural(summary.not_done, "marked account", "marked accounts")} showed no new activity.`, when: "today", to: PAGES[key], action: "View" });
  }
  for (const key of PLATFORMS) {
    const counts = today.accounts[key];
    if (counts?.not_working) rows.push({ key: `${key}-accounts`, tone: "neutral", issue: "Accounts not working", details: `${PLATFORM_NAMES[key]}: ${plural(counts.not_working, key === "quora" ? "profile is" : "account is", key === "quora" ? "profiles are" : "accounts are")} marked not working.`, when: null, to: `/admin/${key}`, action: "Open accounts" });
  }
  return rows;
}

export default function AdminDashboard() {
  const [days, setDays] = useState("30");
  const summary = useCtrSummary(days);
  const [today, setToday] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadToday = useCallback(async () => {
    setLoading(true);
    const requests = [
      ...PLATFORMS.map((key) => [`accounts:${key}`, `/${key}-accounts`]),
      ...CHECKED.map((key) => [`today:${key}`, TODAY[key]]),
      ...CHECKED.map((key) => [`run:${key}`, RUNS[key]]),
    ];
    const settled = await Promise.allSettled(requests.map(([, path]) => API.get(path)));
    const got = Object.fromEntries(requests.map(([key], index) => [key, settled[index]]));
    const value = (key) => (got[key]?.status === "fulfilled" ? got[key].value.data : null);
    setToday({
      accounts: Object.fromEntries(PLATFORMS.map((key) => { const rows = list(got[`accounts:${key}`]); return [key, rows && health(key, rows)]; })),
      results: Object.fromEntries(CHECKED.map((key) => [key, value(`today:${key}`)?.summary || null])),
      runs: Object.fromEntries(CHECKED.map((key) => [key, value(`run:${key}`)])),
      failed: settled.some((result) => result.status === "rejected"),
    });
    setLoading(false);
  }, []);
  useEffect(() => { loadToday(); }, [loadToday]);
  const refresh = () => { loadToday(); summary.reload(); };

  const data = summary.data;
  const per = (key) => data?.platforms[key];
  const totals = data ? sumCounts(CHECKED.map((key) => per(key).totals)) : null;
  const previous = data ? sumCounts(CHECKED.map((key) => per(key).previous)) : null;
  const accounts = today && PLATFORMS.every((key) => today.accounts[key]) ? PLATFORMS.reduce((all, key) => ({ total: all.total + today.accounts[key].total, working: all.working + today.accounts[key].working }), { total: 0, working: 0 }) : null;
  const weekly = data ? CHECKED.map((key) => ({ key, rows: weeks(per(key).daily) })) : [];
  const issues = today ? attention(today) : [];
  const hints = kpiHints(totals, previous, days);
  const range = RANGES.find(([value]) => value === days)?.[1].toLowerCase();

  return <div className="v2-page">
    <h1 className="sr-only">Overview</h1>
    <div className="v2-head">
      <p className="v2-head__line">CTR checks across platforms, and what needs a look today.</p>
      <div className="v2-head__actions">
        <RefreshButton onClick={refresh} busy={loading || summary.loading} />
        <StatusSelect aria-label="Period" value={days} onChange={(event) => setDays(event.target.value)}>{RANGES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</StatusSelect>
        <button type="button" className="v2-btn v2-btn--primary" disabled={!data} onClick={() => exportSummary(data, CHECKED, `ctr_overview_${data.platforms.instagram.from}_${data.today}.csv`)}><Download size={16} aria-hidden="true" /> Export</button>
      </div>
    </div>
    {summary.error && <Notice onRetry={summary.reload}>{summary.error}</Notice>}
    {!loading && today?.failed && <Notice tone="warning">Some of today's figures could not be loaded. They show a dash.</Notice>}

    <Kpis label={`Checks in the ${range}`} loading={summary.loading && !data} items={[
      { label: "Checks", value: totals?.total.toLocaleString("en-IN"), change: totals && countChange(totals.total, previous.total, days), hint: hints.checks },
      { label: "Done", value: totals?.done.toLocaleString("en-IN"), change: totals && countChange(totals.done, previous.done, days), hint: hints.done },
      { label: "Done rate", value: formatRate(doneRate(totals)), change: totals && rateChange(doneRate(totals), doneRate(previous), days, answered(previous)), hint: hints.rate },
      { label: "Working accounts", value: accounts ? `${accounts.working} of ${accounts.total}` : (loading ? "—" : "—"), hint: "Quora counts profiles" },
    ]} />

    <div className="v2-split v2-split--even">
      <Card title="Weekly done rate">
        {data ? <TrendChart title={`Weekly done rate by platform, ${range}`}
          labels={weekly[0]?.rows.map((row) => row.label) || []}
          series={weekly.map(({ key, rows }) => ({ name: PLATFORM_NAMES[key], tone: TONES[key], values: rows.map((row) => doneRate(row.counts)) }))} />
          : (summary.loading ? <SkeletonChart height={200} label="Loading figures" /> : <p className="v2-empty">No figures to show.</p>)}
      </Card>
      <Card title="By platform" flush>
        <div className="v2-table-wrap"><table className="v2-table v2-table--compact">
          <thead><tr><th scope="col">Platform</th><th scope="col" className="v2-num">Checks</th><th scope="col" className="v2-num">Done</th><th scope="col" className="v2-num">Done rate</th></tr></thead>
          <tbody>{CHECKED.map((key) => <tr key={key}>
            <th scope="row"><Link to={PAGES[key]} className="v2-platform"><PlatformMark platform={key} size={20} />{PLATFORM_NAMES[key]}</Link></th>
            <td className="v2-num">{data ? per(key).totals.total.toLocaleString("en-IN") : "—"}</td>
            <td className="v2-num">{data ? per(key).totals.done.toLocaleString("en-IN") : "—"}</td>
            <td className="v2-num">{data ? formatRate(doneRate(per(key).totals)) : "—"}</td>
          </tr>)}</tbody>
        </table></div>
      </Card>
    </div>

    <Card title="Needs attention" flush>
      {loading && !today ? <p className="v2-empty" role="status">Checking today's runs and results…</p>
        : !issues.length ? <p className="v2-empty">Nothing needs attention right now.</p>
        : <div className="v2-table-wrap"><table className="v2-table">
          <thead><tr><th scope="col">Issue</th><th scope="col">Details</th><th scope="col">Detected</th><th scope="col">Action</th></tr></thead>
          <tbody>{issues.map((row) => <tr key={row.key}>
            <th scope="row"><span className="v2-issue"><span className="v2-dot" data-tone={row.tone} aria-hidden="true" />{row.issue}</span></th>
            <td>{row.details}</td>
            <td className="v2-muted">{row.when === "today" ? "Today" : row.when ? formatDateTime(row.when) : "Now"}</td>
            <td><Link className="v2-link" to={row.to}>{row.action}</Link></td>
          </tr>)}</tbody>
        </table></div>}
    </Card>
  </div>;
}
