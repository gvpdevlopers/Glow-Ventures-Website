// Overview for the team: the shared accounts by status, and how much of
// today's CTR work has been marked on each platform.
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { REDDIT_CTR_ENABLED } from "../../config/platforms";
import API from "../../services/api";
import { getQuoraProfiles } from "../../utils/quoraProfiles";
import { Notice, RefreshButton } from "../../components/ui";
import { Card, Kpis, Pill, PlatformMark } from "../../components/v2";
import { dayLabel, todayIST } from "../../utils/format";
import { SkeletonTableRows } from "../../../../../components/dash/Skeleton";

const platforms = [{ key: "instagram", label: "Instagram" }, { key: "reddit", label: "Reddit" }, { key: "quora", label: "Quora" }];

export default function EmployeeDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [instagram, reddit, quora, claims, redditClaims] = await Promise.all([
        API.get("/instagram-accounts"), API.get("/reddit-accounts"), API.get("/quora-accounts"),
        API.get("/ctr/today"), REDDIT_CTR_ENABLED ? API.get("/reddit/ctr/my-today") : Promise.resolve({ data: [] }),
      ]);
      if (![instagram.data, reddit.data, quora.data, claims.data, redditClaims.data].every(Array.isArray)) throw new Error("Invalid response");
      const accountLists = { instagram: instagram.data, reddit: reddit.data, quora: quora.data };
      const marked = { instagram: new Set(), reddit: new Set(), quora: new Set() };
      for (const claim of claims.data) {
        if (!marked[claim.platform] || !claim.accountId) continue;
        const id = String(claim.accountId);
        if (claim.platform !== "quora") { marked[claim.platform].add(id); continue; }
        const number = /profile_([12])$/.exec(claim.taskId || "")?.[1];
        if (number) marked.quora.add(`${id}:${number}`); else { marked.quora.add(`${id}:1`); marked.quora.add(`${id}:2`); }
      }
      for (const claim of redditClaims.data) { const id = claim.redditAccountId?._id || claim.redditAccountId; if (id) marked.reddit.add(String(id)); }
      setData({ accountLists, marked });
    } catch {
      setError("Could not load the accounts or today's marks. Try again.");
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const all = data ? [...data.accountLists.instagram, ...data.accountLists.reddit, ...data.accountLists.quora.flatMap(getQuoraProfiles)] : [];
  const count = (status) => all.filter((account) => account.status === status).length;
  const rows = data ? platforms.map(({ key, label }) => {
    const accounts = data.accountLists[key]; const ids = data.marked[key];
    const profiles = key === "quora" ? accounts.flatMap((account) => getQuoraProfiles(account).map((profile) => ({ id: `${account._id}:${profile.number}`, status: profile.status }))) : accounts.map((account) => ({ id: String(account._id), status: account.status }));
    const marked = profiles.filter((profile) => ids.has(profile.id)).length;
    const remaining = profiles.filter((profile) => profile.status !== "not_working" && !ids.has(profile.id)).length;
    const working = profiles.filter((profile) => profile.status !== "not_working").length;
    return { key, label, size: profiles.length, unit: key === "quora" ? "profile" : "account", marked, remaining, working, enabled: key !== "reddit" || REDDIT_CTR_ENABLED };
  }) : [];
  const markedAll = rows.reduce((sum, row) => sum + (row.enabled ? row.marked : 0), 0);
  const workingAll = rows.reduce((sum, row) => sum + (row.enabled ? row.working : 0), 0);

  return <div className="v2-page ctr-page">
    <h1 className="sr-only">Overview</h1>
    <div className="v2-head">
      <p className="v2-head__line">The shared accounts, and how much of today's CTR work the team has marked. {dayLabel(todayIST())}.</p>
      <div className="v2-head__actions"><RefreshButton onClick={load} busy={loading} /></div>
    </div>
    {error && <Notice onRetry={load}>{error}</Notice>}
    {!error && <Kpis loading={loading && !data} label="Accounts and today's work" items={[
      { label: "Accounts", value: all.length, hint: "Quora counts profiles" },
      { label: "Working", value: count("working") },
      { label: "Needs attention", value: count("suspicious") + count("not_working"), hint: `${count("suspicious")} suspicious, ${count("not_working")} not working` },
      { label: "Marked today", value: data ? `${markedAll} of ${workingAll}` : "—", hint: "Working accounts" },
    ]} />}
    {!error && <Card title="Today's work" flush>
      <div className="v2-table-wrap" role="region" aria-label="Today's work by platform" tabIndex={0}>
        <table className="v2-table">
          <thead><tr><th scope="col">Platform</th><th scope="col">Accounts</th><th scope="col">Marked</th><th scope="col">Remaining</th><th scope="col"><span className="sr-only">Open</span></th></tr></thead>
          <tbody>
            {loading && !data ? <SkeletonTableRows rows={5} columns={5} label="Loading today's work" /> : rows.map((row) => <tr key={row.key}>
              <td><span className="v2-issue"><PlatformMark platform={row.key} />{row.label}</span></td>
              <td>{row.size} {row.unit}{row.size === 1 ? "" : "s"}</td>
              <td>{row.enabled ? row.marked : <span className="v2-muted">CTR paused</span>}</td>
              <td>{row.enabled ? (row.remaining ? row.remaining : <Pill tone="good" dot>All marked</Pill>) : <span className="v2-muted">—</span>}</td>
              <td className="v2-cell-actions"><Link className="v2-link" to={`/employee/${row.key}`}>Open accounts<ArrowRight size={15} aria-hidden="true" /></Link></td>
            </tr>)}
          </tbody>
        </table>
      </div>
      <p className="v2-foot v2-card__pad">Marked by the team; verification runs separately. Not-working accounts are left out of what remains.</p>
    </Card>}
  </div>;
}
