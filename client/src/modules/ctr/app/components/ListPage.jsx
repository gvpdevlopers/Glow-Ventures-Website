// Keywords and daily tasks: everyone reads and copies them; managers add
// (one per line, duplicates skipped), remove and export them.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Download, Plus, Search, Trash2 } from "lucide-react";
import API from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import { isVisiblePlatform, BHW_ENABLED, REDDIT_CTR_ENABLED } from "../config/platforms";
import StatusSelect from "./StatusSelect";
import ConfirmDialog from "./ConfirmDialog";
import CopyTextButton from "./employee/CopyTextButton";
import { Notice, RefreshButton } from "./ui";
import { Card, Pill, PlatformMark } from "./v2";
import { getQuoraProfiles } from "../utils/quoraProfiles";
import { percent } from "../utils/screens";
import { PLATFORM_NAMES, downloadFile, errorText } from "../utils/format";
import { SkeletonLine, SkeletonTableRows, SkeletonText } from "../../../../components/dash/Skeleton";

const KINDS = {
  keywords: {
    api: "/keywords", text: "keyword", many: "keywords", title: "Keywords", one: "keyword", other: "keywords",
    description: { manage: "Search terms the team uses for CTR work. Add them per platform, one per line; repeats are skipped.", team: "Search terms for today's CTR work. Copy one, then search for it on the platform." },
    placeholder: "shopify store tips\nsmall business marketing",
    exportPath: "/keywords/export/csv", file: "ctr_keywords.csv",
  },
  tasks: {
    api: "/platform-tasks", text: "keywordOrTask", many: "tasks", title: "Daily tasks", one: "task", other: "tasks",
    description: { manage: "The work the team does on each platform every day. Add tasks per platform, one per line; repeats are skipped.", team: "Today's work on each platform. Copy a task if you need its text." },
    placeholder: "Follow five relevant accounts\nLeave two useful comments",
    exportPath: "/platform-tasks/export/csv", file: "ctr_daily_tasks.csv",
  },
};
const PLATFORMS = ["instagram", "reddit", "quora", ...(BHW_ENABLED ? ["bhw"] : [])];
const plural = (count, kind) => `${count} ${count === 1 ? kind.one : kind.other}`;

/**
 * Today's progress for the daily tasks screen: working accounts (Quora: working profiles)
 * and how many already carry today's mark, per platform. Marks are team-wide.
 */
function useTodayProgress(enabled) {
  const [state, setState] = useState({ loading: enabled, failed: false, platforms: [] });
  const load = useCallback(async () => {
    if (!enabled) return;
    setState((old) => ({ ...old, loading: true, failed: false }));
    try {
      const wanted = ["instagram", "quora", ...(REDDIT_CTR_ENABLED ? ["reddit"] : [])];
      const [lists, today, reddit] = await Promise.all([
        Promise.all(wanted.map((key) => API.get(`/${key}-accounts`).then(({ data }) => data || []))),
        API.get("/ctr/today").then(({ data }) => data || []),
        REDDIT_CTR_ENABLED ? API.get("/reddit/ctr/my-today").then(({ data }) => data || []) : Promise.resolve([]),
      ]);
      const platforms = wanted.map((key, index) => {
        const accounts = lists[index];
        if (key === "quora") {
          const done = new Set();
          for (const row of today) {
            if (row.platform !== "quora") continue;
            const number = /profile_([12])$/.exec(row.taskId || "")?.[1];
            if (number) done.add(`${row.accountId}:${number}`); else { done.add(`${row.accountId}:1`); done.add(`${row.accountId}:2`); }
          }
          const working = accounts.flatMap((account) => getQuoraProfiles(account).filter((profile) => profile.status !== "not_working").map((profile) => `${account._id}:${profile.number}`));
          return { key, total: working.length, done: working.filter((id) => done.has(id)).length, unit: "profiles" };
        }
        const marks = new Set(key === "reddit" ? reddit.map((row) => String(row.redditAccountId?._id || row.redditAccountId)) : today.filter((row) => row.platform === key).map((row) => String(row.accountId)));
        const working = accounts.filter((account) => account.status !== "not_working");
        return { key, total: working.length, done: working.filter((account) => marks.has(String(account._id))).length, unit: "accounts" };
      });
      setState({ loading: false, failed: false, platforms });
    } catch { setState({ loading: false, failed: true, platforms: [] }); }
  }, [enabled]);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load };
}

export default function ListPage({ kind: kindName }) {
  const kind = KINDS[kindName];
  const isTasks = kindName === "tasks";
  const { isAdmin } = useAuth();
  const area = isAdmin ? "/admin" : "/employee";
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [platform, setPlatform] = useState("instagram");
  const [text, setText] = useState("");
  const [adding, setAdding] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [addNotice, setAddNotice] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [listNotice, setListNotice] = useState(null);
  const [exporting, setExporting] = useState(false);
  const progress = useTodayProgress(isTasks);

  const load = useCallback(async () => {
    setLoading(true); setLoadError("");
    try {
      const { data } = await API.get(kind.api);
      setItems((data || []).filter((item) => isVisiblePlatform(item.platform)));
    } catch (error) {
      setLoadError(errorText(error, `Could not load ${kind.other}. Try again.`));
    } finally { setLoading(false); }
  }, [kind]);
  useEffect(() => { load(); }, [load]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => (filter === "all" || item.platform === filter) && (!q || String(item[kind.text] || "").toLowerCase().includes(q)));
  }, [items, filter, search, kind]);
  const countFor = (key) => items.filter((item) => item.platform === key).length;

  const add = async (event) => {
    event.preventDefault();
    const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    setAddNotice(null);
    if (!lines.length) { setAddNotice({ tone: "error", text: `Type at least one ${kind.one}.` }); return; }
    setAdding(true);
    try {
      const { data } = await API.post(kind.api, { platform, [kind.many]: lines });
      setText("");
      setAddNotice({ tone: "success", text: `${plural(data.added, kind)} added to ${PLATFORM_NAMES[platform]}${data.skipped ? `; ${data.skipped} already on the list` : ""}.` });
      await load();
    } catch (error) {
      setAddNotice({ tone: "error", text: errorText(error, `Could not add the ${kind.other}. Try again.`) });
    } finally { setAdding(false); }
  };

  const remove = async () => {
    setListNotice(null);
    try {
      await API.delete(`${kind.api}/${deleting._id}`);
      setListNotice({ tone: "success", text: `Deleted "${deleting[kind.text]}".` });
      await load();
    } catch (error) {
      setListNotice({ tone: "error", text: errorText(error, `Could not delete the ${kind.one}. Try again.`) });
    }
  };

  const exportList = async () => {
    setExporting(true); setListNotice(null);
    const problem = await downloadFile(kind.exportPath, kind.file, `Could not export ${kind.other}. Try again.`);
    setExporting(false);
    if (problem) setListNotice({ tone: "error", text: problem });
  };

  const totals = progress.platforms.reduce((sum, row) => ({ done: sum.done + row.done, total: sum.total + row.total }), { done: 0, total: 0 });
  const share = totals.total ? totals.done / totals.total : 0;
  const colSpan = 3;

  const addCard = isAdmin && addOpen && <Card title={`Add ${kind.other}`} id="ctr-list-add">
    <form onSubmit={add} noValidate>
      <div className="v2-form-rows">
        <div className="v2-form-row">
          <span className="v2-form-row__label" id="ctr-list-platform">Platform</span>
          <div className="v2-form-row__field"><div className="v2-platforms" role="group" aria-labelledby="ctr-list-platform">
            {PLATFORMS.map((key) => <button key={key} type="button" aria-pressed={platform === key} onClick={() => setPlatform(key)}><PlatformMark platform={key} />{PLATFORM_NAMES[key]}</button>)}
          </div></div>
        </div>
        <div className="v2-form-row">
          <label htmlFor="ctr-list-text">{kind.title}</label>
          <div className="v2-form-row__field">
            <textarea id="ctr-list-text" value={text} onChange={(event) => setText(event.target.value)} placeholder={kind.placeholder} rows={4} aria-describedby="ctr-list-hint" />
            <span id="ctr-list-hint" className="ctr-field-hint">One {kind.one} per line. Repeats already on the {PLATFORM_NAMES[platform]} list are skipped.</span>
          </div>
        </div>
      </div>
      <div className="v2-actions">
        <button type="button" className="v2-btn" onClick={() => { setAddOpen(false); setAddNotice(null); }}>Close</button>
        <button type="submit" className="v2-btn v2-btn--primary" disabled={adding}>{adding ? "Adding…" : `Add ${kind.other}`}</button>
      </div>
    </form>
    {addNotice && <div className="ctr-after"><Notice tone={addNotice.tone}>{addNotice.text}</Notice></div>}
  </Card>;

  const table = <Card flush>
    <div className="v2-toolbar">
      <label className="ctr-search"><Search size={16} aria-hidden="true" /><span className="sr-only">Search {kind.other}</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${kind.other}`} /></label>
      {isTasks && <StatusSelect aria-label="Filter by platform" value={filter} onChange={(event) => setFilter(event.target.value)}>
        <option value="all">All platforms</option>
        {PLATFORMS.map((key) => <option key={key} value={key}>{PLATFORM_NAMES[key]}</option>)}
      </StatusSelect>}
      <span className="v2-toolbar__count">{loading ? <SkeletonLine label="Loading" width="6rem" /> : `${shown.length} of ${plural(items.length, kind)}`}</span>
    </div>
    <div className="v2-table-wrap" role="region" aria-label={kind.title} tabIndex={0}>
      <table className="v2-table">
        <thead><tr><th scope="col">{isTasks ? "Task" : "Keyword"}</th><th scope="col">Platform</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>
          {loading ? <SkeletonTableRows rows={6} columns={colSpan} label={`Loading ${kind.other}`} />
            : !shown.length ? <tr><td colSpan={colSpan} className="v2-empty">{items.length ? `No ${kind.other} match these filters.` : isAdmin ? `No ${kind.other} yet. Add the first ones.` : `No ${kind.other} yet. A manager adds them.`}</td></tr>
            : shown.map((item) => <tr key={item._id}>
              <td className="v2-wrap"><strong>{item[kind.text]}</strong></td>
              <td><span className="v2-cell-main"><PlatformMark platform={item.platform} />{PLATFORM_NAMES[item.platform] || item.platform}</span></td>
              <td className="v2-cell-actions">
                <CopyTextButton value={item[kind.text]} label={`"${item[kind.text]}"`} />
                {isAdmin && <button type="button" className="v2-icon-btn" onClick={() => setDeleting(item)} aria-label={`Delete "${item[kind.text]}"`} title="Delete"><Trash2 size={16} aria-hidden="true" /></button>}
              </td>
            </tr>)}
        </tbody>
      </table>
    </div>
  </Card>;

  return <div className="v2-page ctr-page">
    {deleting && <ConfirmDialog title={`Delete this ${kind.one}?`} description={`"${deleting[kind.text]}" will be removed from the ${PLATFORM_NAMES[deleting.platform] || ""} list for the whole team.`} onClose={() => setDeleting(null)} onConfirm={remove} />}
    <h1 className="sr-only">{kind.title}</h1>
    <div className="v2-head">
      <p className="v2-head__line">{isAdmin ? kind.description.manage : kind.description.team}</p>
      <div className="v2-head__actions">
        <RefreshButton onClick={() => { load(); progress.reload(); }} busy={loading || progress.loading} />
        {isAdmin && <button type="button" className="v2-btn" onClick={exportList} disabled={exporting}><Download size={16} aria-hidden="true" /> {exporting ? "Preparing…" : "Export CSV"}</button>}
        {isAdmin && <button type="button" className="v2-btn v2-btn--primary" aria-expanded={addOpen} aria-controls="ctr-list-add" onClick={() => setAddOpen((open) => !open)}><Plus size={16} aria-hidden="true" /> Add {kind.one}</button>}
      </div>
    </div>
    {loadError && <Notice onRetry={load}>{loadError}</Notice>}
    {listNotice && <Notice tone={listNotice.tone}>{listNotice.text}</Notice>}
    {addCard}

    {isTasks ? <>
      <Card title="Today's progress">
        {progress.failed ? <Notice onRetry={progress.reload}>Could not load today's marks. Try again.</Notice>
          : <div className="v2-progress">
            <strong>{progress.loading ? <SkeletonLine label="Loading today's marks" width="16rem" /> : `${totals.done} of ${totals.total} working accounts marked today`}</strong>
            <span className="v2-progress__track" role="progressbar" aria-label="Accounts marked today" aria-valuemin={0} aria-valuemax={totals.total || 1} aria-valuenow={totals.done}><span className="v2-progress__fill" style={{ width: `${Math.round(share * 100)}%` }} /></span>
            <span className="v2-progress__pct">{progress.loading ? "" : percent(share)}</span>
          </div>}
      </Card>
      <div className="v2-split">
        {table}
        <Card title="Left to mark today">
          {progress.loading ? <SkeletonText lines={4} label="Loading what is left to mark" /> : progress.failed ? <p className="v2-empty">Not available right now.</p>
            : <ul className="v2-left-list">{progress.platforms.map((row) => {
              const left = row.total - row.done;
              return <li key={row.key}>
                <span className="v2-issue"><PlatformMark platform={row.key} />{PLATFORM_NAMES[row.key]}</span>
                <span className="v2-left-list__value">{left ? `${left} ${left === 1 ? row.unit.replace(/s$/, "") : row.unit}` : <Pill tone="good" dot>All marked</Pill>}</span>
                {left > 0 && <Link className="v2-link v2-small" to={`${area}/${row.key}`}>Open</Link>}
              </li>;
            })}</ul>}
          <p className="v2-foot">Counts leave out accounts marked not working. Quora counts profiles.</p>
        </Card>
      </div>
    </> : <div className="v2-split v2-split--side">
      <ul className="v2-sidelist" aria-label="Filter keywords by platform">
        {[["all", "All platforms", items.length], ...PLATFORMS.map((key) => [key, PLATFORM_NAMES[key], countFor(key)])].map(([key, label, count]) => <li key={key}>
          <button type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>{key !== "all" && <PlatformMark platform={key} />}{label}<span className="v2-sidelist__count">{loading ? "" : count}</span></button>
        </li>)}
      </ul>
      {table}
    </div>}
  </div>;
}
