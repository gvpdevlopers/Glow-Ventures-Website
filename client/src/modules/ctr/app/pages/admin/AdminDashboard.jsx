// Overview for managers: today's CTR checks per platform, the shared accounts
// by health, and the team's lists. Every row opens the screen behind it, and
// one failed request leaves the rest of the page working.
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import API from "../../services/api";
import { BHW_ENABLED, REDDIT_CTR_ENABLED } from "../../config/platforms";
import { countQuoraProfiles } from "../../utils/quoraProfiles";
import { Metrics, Notice, PageHead, RefreshButton } from "../../components/ui";
import { PLATFORM_NAMES, dayLabel, todayIST } from "../../utils/format";

const PLATFORMS = ["instagram", "reddit", "quora", ...(BHW_ENABLED ? ["bhw"] : [])];
const MONITORS = [
  ["instagram", "/admin/instagram/dashboard", "/admin/instagram-ctr"],
  ...(REDDIT_CTR_ENABLED ? [["reddit", "/admin/reddit/ctr-status", "/admin/reddit-ctr"]] : []),
  ["quora", "/admin/quora/dashboard", "/admin/quora-ctr"],
];
const list = (result) => (result?.status === "fulfilled" && Array.isArray(result.value?.data) ? result.value.data : null);

function health(platform, accounts) {
  if (platform === "quora") return countQuoraProfiles(accounts);
  const counts = { total: accounts.length, working: 0, suspicious: 0, not_working: 0 };
  for (const account of accounts) if (Object.hasOwn(counts, account.status)) counts[account.status] += 1;
  return counts;
}

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const requests = [
      ["team", "/admin/employees"], ["tasks", "/platform-tasks"], ["keywords", "/keywords"],
      ...PLATFORMS.map((key) => [`accounts:${key}`, `/${key}-accounts`]),
      ...MONITORS.map(([key, path]) => [`ctr:${key}`, path]),
    ];
    const settled = await Promise.allSettled(requests.map(([, path]) => API.get(path)));
    const got = Object.fromEntries(requests.map(([key], index) => [key, settled[index]]));
    const team = list(got.team);
    const accounts = Object.fromEntries(PLATFORMS.map((key) => { const rows = list(got[`accounts:${key}`]); return [key, rows && { rows, ...health(key, rows) }]; }));
    const ctr = Object.fromEntries(MONITORS.map(([key]) => {
      const result = got[`ctr:${key}`];
      const summary = result.status === "fulfilled" ? result.value?.data?.summary : null;
      return [key, summary || null];
    }));
    setData({
      team: team && team.filter((person) => person.isActive !== false).length,
      tasks: list(got.tasks)?.length ?? null,
      keywords: list(got.keywords)?.length ?? null,
      accounts, ctr,
      failed: settled.some((result) => result.status === "rejected"),
    });
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const ctrRows = MONITORS.map(([key, , page]) => ({ key, page, summary: data?.ctr[key] }));
  const loaded = ctrRows.filter((row) => row.summary);
  const sum = (pick) => (loaded.length ? loaded.reduce((total, row) => total + pick(row.summary), 0) : null);
  const accountTotal = data && PLATFORMS.every((key) => data.accounts[key]) ? PLATFORMS.reduce((total, key) => total + data.accounts[key].total, 0) : null;
  const show = (value) => (value == null ? "—" : value);
  const attention = sum((s) => (s.suspicious || 0) + (s.partial || 0) + (s.not_done || 0));

  return <div className="ctr-page">
    <PageHead title="Overview" description="Today's CTR checks, the shared accounts and the team's lists. Open a row to see the details.">
      <RefreshButton onClick={load} busy={loading} />
    </PageHead>
    {!loading && data?.failed && <Notice onRetry={load}>Some numbers could not be loaded. They show a dash.</Notice>}

    <Metrics loading={loading && !data} label="Summary" items={[
      { label: "Team members", value: show(data?.team) },
      { label: "Accounts", value: show(accountTotal) },
      { label: "Marked today", value: show(sum((s) => s.total || 0)) },
      { label: "Needs attention", value: show(attention), tone: attention ? "warning" : undefined, hint: "Not done or needs review" },
    ]} />

    <section className="ctr-card" aria-labelledby="ctr-today">
      <div className="ctr-card-head"><div><h2 id="ctr-today">Today's CTR</h2><p>{dayLabel(todayIST())}, India time. What the team marked and what verification found.</p></div></div>
      <div className="ctr-table-scroll">
        <table className="ctr-table">
          <thead><tr><th scope="col">Platform</th><th scope="col" className="ctr-num">Marked</th><th scope="col" className="ctr-num">Done</th><th scope="col" className="ctr-num">Needs review</th><th scope="col" className="ctr-num">Not done</th><th scope="col" className="ctr-num">Pending</th><th scope="col" className="ctr-num">Unavailable</th></tr></thead>
          <tbody>{ctrRows.map(({ key, page, summary }) => <tr key={key}>
            <th scope="row"><Link to={page}>{PLATFORM_NAMES[key]} CTR</Link>{!loading && !summary && <span className="ctr-muted">Could not load</span>}</th>
            {[summary?.total, summary?.done, summary && (summary.suspicious || 0) + (summary.partial || 0), summary?.not_done, summary?.pending, summary?.unavailable].map((value, index) => <td key={index} className="ctr-num">{loading && !data ? "—" : show(value)}</td>)}
          </tr>)}</tbody>
        </table>
      </div>
      <p className="ctr-footnote ctr-after">Quora counts profiles, and its partial results count as needs review.</p>
    </section>

    <div className="ctr-grid-2">
      <section className="ctr-card" aria-labelledby="ctr-accounts">
        <div className="ctr-card-head"><div><h2 id="ctr-accounts">Accounts</h2><p>Shared accounts by status. Quora counts profiles.</p></div></div>
        <div className="ctr-table-scroll">
          <table className="ctr-table">
            <thead><tr><th scope="col">Platform</th><th scope="col" className="ctr-num">Accounts</th><th scope="col" className="ctr-num">Working</th><th scope="col" className="ctr-num">Suspicious</th><th scope="col" className="ctr-num">Not working</th></tr></thead>
            <tbody>{PLATFORMS.map((key) => { const counts = data?.accounts[key]; return <tr key={key}>
              <th scope="row"><Link to={`/admin/${key}`}>{PLATFORM_NAMES[key]}</Link>{!loading && data && !counts && <span className="ctr-muted">Could not load</span>}</th>
              {[counts?.total, counts?.working, counts?.suspicious, counts?.not_working].map((value, index) => <td key={index} className="ctr-num">{show(value)}</td>)}
            </tr>; })}</tbody>
          </table>
        </div>
      </section>

      <section className="ctr-card" aria-labelledby="ctr-lists">
        <div className="ctr-card-head"><div><h2 id="ctr-lists">Lists</h2><p>What the team works from each day.</p></div></div>
        <ul className="ctr-list">
          <li><Link className="ctr-list-text" to="/admin/tasks">Daily tasks</Link><span className="ctr-num">{show(data?.tasks)}</span></li>
          <li><Link className="ctr-list-text" to="/admin/keywords">Keywords</Link><span className="ctr-num">{show(data?.keywords)}</span></li>
        </ul>
      </section>
    </div>
  </div>;
}
