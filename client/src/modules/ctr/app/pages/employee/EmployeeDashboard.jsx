import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, RefreshCw } from "lucide-react";
import { REDDIT_CTR_ENABLED } from "../../config/platforms";
import API from "../../services/api";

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
      for (const claim of claims.data) if (marked[claim.platform] && claim.accountId) { const id = String(claim.accountId); if (claim.platform === "quora") { const number = /profile_([12])$/.exec(claim.taskId || "")?.[1]; if (number) marked.quora.add(`${id}:${number}`); else { marked.quora.add(`${id}:1`); marked.quora.add(`${id}:2`); } } else marked[claim.platform].add(id); }
      for (const claim of redditClaims.data) { const id = claim.redditAccountId?._id || claim.redditAccountId; if (id) marked.reddit.add(String(id)); }
      setData({ accountLists, marked });
    } catch {
      setError("Unable to load account or claim data. Please retry.");
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const all = data ? platforms.flatMap(({ key }) => data.accountLists[key]) : [];
  const stats = [["Total accounts", all.length], ["Working", all.filter(a => a.status === "working").length], ["Suspicious", all.filter(a => a.status === "suspicious").length], ["Not working", all.filter(a => a.status === "not_working").length]];
  return <div className="employee-overview space-y-6">
    <div className="dashboard-heading"><div><span className="eyebrow">WORKSPACE OVERVIEW</span><h2>Dashboard</h2><p>Pick up where your team left off today.</p></div><button type="button" onClick={load} disabled={loading} className="dashboard-refresh"><RefreshCw size={16} /> {loading ? "Refreshing…" : "Refresh"}</button></div>
    {error && <div role="alert" className="employee-overview-error">{error} <button type="button" onClick={load}>Retry</button></div>}
    {loading ? <div className="dashboard-panel" role="status">Loading workspace…</div> : !error && data && <>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">{stats.map(([label, value]) => <div className="metric-card" key={label}><p className="employee-overview-label">{label}</p><strong>{value}</strong></div>)}</div>
      <section className="dashboard-panel"><div className="panel-heading"><div><h3>Today’s work</h3><p>Marked by the team; verification is separate. Not-working accounts are excluded from remaining.</p></div></div>
        <div className="employee-overview-platforms">{platforms.map(({ key, label }) => {
          const accounts = data.accountLists[key]; const ids = data.marked[key];
          const profiles = key === "quora" ? accounts.flatMap(a => [1, ...((a.name2 || a.email2 || a.profileUrl2) ? [2] : [])].map(n => ({ id: `${a._id}:${n}`, status: a[`profileStatus${n}`] || a.status }))) : accounts.map(a => ({ id: String(a._id), status: a.status }));
          const marked = profiles.filter(a => ids.has(a.id)).length;
          const remaining = profiles.filter(a => a.status !== "not_working" && !ids.has(a.id)).length;
          const enabled = key !== "reddit" || REDDIT_CTR_ENABLED;
          return <Link className="employee-overview-platform" key={key} to={`/employee/${key}`}><span className={`platform-symbol platform-${key}`}>{label[0]}</span><span className="employee-overview-platform-name"><strong>{label}</strong><small>{key === "quora" ? `${profiles.length} profiles` : `${accounts.length} accounts`}</small></span><span className="employee-overview-progress">{enabled ? <><strong>{marked} marked</strong><small>{remaining} remaining</small></> : <small>CTR paused</small>}</span><ArrowRight size={17} aria-hidden="true" /></Link>;
        })}</div>
      </section>
    </>}
  </div>;
}
