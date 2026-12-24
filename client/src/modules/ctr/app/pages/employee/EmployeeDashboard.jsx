// Overview for the team: the shared accounts by status, and how much of
// today's CTR work has been marked on each platform.
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { REDDIT_CTR_ENABLED } from "../../config/platforms";
import API from "../../services/api";
import { getQuoraProfiles } from "../../utils/quoraProfiles";
import { Metrics, Notice, PageHead, RefreshButton } from "../../components/ui";
import { dayLabel, todayIST } from "../../utils/format";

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

  return <div className="ctr-page">
    <PageHead title="Overview" description="The shared accounts, and how much of today's CTR work the team has marked.">
      <RefreshButton onClick={load} busy={loading} />
    </PageHead>
    {error && <Notice onRetry={load}>{error}</Notice>}
    {!error && <Metrics loading={loading && !data} label="Accounts by status" items={[
      { label: "Accounts", value: all.length, hint: "Quora counts profiles" },
      { label: "Working", value: count("working"), tone: "good" },
      { label: "Suspicious", value: count("suspicious"), tone: "warning" },
      { label: "Not working", value: count("not_working"), tone: "bad" },
    ]} />}
    {!error && <section className="ctr-card" aria-labelledby="ctr-today-work">
      <div className="ctr-card-head"><div><h2 id="ctr-today-work">Today's work</h2><p>{dayLabel(todayIST())}. Marked by the team; verification runs separately. Not-working accounts are left out of what remains.</p></div></div>
      {loading && !data ? <p className="ctr-empty" role="status">Loading today's work…</p> : data && <div className="employee-overview-platforms">{platforms.map(({ key, label }) => {
        const accounts = data.accountLists[key]; const ids = data.marked[key];
        const profiles = key === "quora" ? accounts.flatMap((account) => getQuoraProfiles(account).map((profile) => ({ id: `${account._id}:${profile.number}`, status: profile.status }))) : accounts.map((account) => ({ id: String(account._id), status: account.status }));
        const marked = profiles.filter((profile) => ids.has(profile.id)).length;
        const remaining = profiles.filter((profile) => profile.status !== "not_working" && !ids.has(profile.id)).length;
        const enabled = key !== "reddit" || REDDIT_CTR_ENABLED;
        const size = key === "quora" ? `${profiles.length} profile${profiles.length === 1 ? "" : "s"}` : `${accounts.length} account${accounts.length === 1 ? "" : "s"}`;
        return <Link className="employee-overview-platform" key={key} to={`/employee/${key}`}>
          <span className="employee-overview-platform-name"><strong>{label}</strong><small>{size}</small></span>
          <span className="employee-overview-progress">{enabled ? <><strong>{marked} marked</strong><small>{remaining} remaining</small></> : <small>CTR paused</small>}</span>
          <ArrowRight size={17} aria-hidden="true" />
        </Link>;
      })}</div>}
    </section>}
  </div>;
}
