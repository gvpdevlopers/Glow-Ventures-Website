// Keywords and daily tasks: everyone reads and copies them; managers add
// (one per line, duplicates skipped), remove and export them.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, Trash2 } from "lucide-react";
import API from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import { isVisiblePlatform, BHW_ENABLED } from "../config/platforms";
import StatusSelect from "./StatusSelect";
import ConfirmDialog from "./ConfirmDialog";
import CopyTextButton from "./employee/CopyTextButton";
import { ExportButton, Notice, PageHead, PlatformBadge, RefreshButton } from "./ui";
import { PLATFORM_NAMES, downloadFile, errorText } from "../utils/format";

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

export default function ListPage({ kind: kindName }) {
  const kind = KINDS[kindName];
  const { isAdmin } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [platform, setPlatform] = useState("instagram");
  const [text, setText] = useState("");
  const [adding, setAdding] = useState(false);
  const [addNotice, setAddNotice] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [listNotice, setListNotice] = useState(null);
  const [exporting, setExporting] = useState(false);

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

  return <div className="ctr-page">
    {deleting && <ConfirmDialog title={`Delete this ${kind.one}?`} description={`"${deleting[kind.text]}" will be removed from the ${PLATFORM_NAMES[deleting.platform] || ""} list for the whole team.`} onClose={() => setDeleting(null)} onConfirm={remove} />}
    <PageHead title={kind.title} description={isAdmin ? kind.description.manage : kind.description.team}>
      {isAdmin && <ExportButton onClick={exportList} busy={exporting} />}
      <RefreshButton onClick={load} busy={loading} />
    </PageHead>

    {isAdmin && <section className="ctr-card" aria-labelledby="ctr-list-add">
      <div className="ctr-card-head"><div><h2 id="ctr-list-add">Add {kind.other}</h2><p>Pick the platform, then type or paste one {kind.one} per line.</p></div></div>
      <form onSubmit={add}>
        <div className="ctr-segmented" role="group" aria-label="Platform for new items">
          {PLATFORMS.map((key) => <button key={key} type="button" aria-pressed={platform === key} onClick={() => setPlatform(key)}>{PLATFORM_NAMES[key]}</button>)}
        </div>
        <div className="ctr-field ctr-after">
          <label htmlFor="ctr-list-text">{kind.title} for {PLATFORM_NAMES[platform]}</label>
          <textarea id="ctr-list-text" value={text} onChange={(event) => setText(event.target.value)} placeholder={kind.placeholder} rows={4} className="ctr-plain" />
        </div>
        <div className="ctr-form-actions"><button type="submit" className="ctr-btn ctr-btn-primary" disabled={adding}>{adding ? "Adding…" : `Add ${kind.other}`}</button></div>
      </form>
      {addNotice && <div className="ctr-after"><Notice tone={addNotice.tone}>{addNotice.text}</Notice></div>}
    </section>}

    {loadError && <Notice onRetry={load}>{loadError}</Notice>}
    {listNotice && <Notice tone={listNotice.tone}>{listNotice.text}</Notice>}
    <div className="ctr-toolbar">
      <label className="ctr-search"><Search size={16} aria-hidden="true" /><span className="sr-only">Search {kind.other}</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${kind.other}`} /></label>
      <StatusSelect aria-label="Filter by platform" value={filter} onChange={(event) => setFilter(event.target.value)}>
        <option value="all">All platforms</option>
        {PLATFORMS.map((key) => <option key={key} value={key}>{PLATFORM_NAMES[key]}</option>)}
      </StatusSelect>
      <span className="ctr-count">{loading ? "Loading…" : `${shown.length} of ${plural(items.length, kind)}`}</span>
    </div>

    <section className="ctr-card" aria-label={kind.title}>
      {loading ? <p className="ctr-empty" role="status">Loading {kind.other}…</p>
        : !shown.length ? <p className="ctr-empty">{items.length ? `No ${kind.other} match these filters.` : isAdmin ? `No ${kind.other} yet. Add the first ones above.` : `No ${kind.other} yet. A manager adds them.`}</p>
        : <ul className="ctr-list">{shown.map((item) => <li key={item._id}>
          <span className="ctr-list-text">{item[kind.text]}</span>
          <span className="ctr-list-actions">
            <PlatformBadge platform={item.platform} />
            <CopyTextButton value={item[kind.text]} label={`"${item[kind.text]}"`} />
            {isAdmin && <button type="button" className="ctr-btn ctr-btn-small ctr-btn-icon ctr-btn-danger" onClick={() => setDeleting(item)} aria-label={`Delete "${item[kind.text]}"`} title="Delete"><Trash2 size={15} aria-hidden="true" /></button>}
          </span>
        </li>)}</ul>}
    </section>
  </div>;
}
