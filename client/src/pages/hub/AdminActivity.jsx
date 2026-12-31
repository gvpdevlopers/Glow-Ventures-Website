import DateField from "../../components/dash/DateField";
import { useCallback, useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import CustomSelect from "../../components/CustomSelect";
import useAsyncResource from "../../hooks/useAsyncResource";
import hubService from "../../services/hubService";
import { PageHeader, SkeletonTable } from "../../components/dash";

const MODULE_NAMES = { core: "People and access", content: "Content", hr: "HR", tasks: "Tasks" };
const MODULE_OPTIONS = [{ value: "", label: "All modules" }, ...Object.entries(MODULE_NAMES).map(([value, label]) => ({ value, label }))];

const ZONE = "Asia/Kolkata";
const dayKey = (value) => new Date(value).toLocaleDateString("en-CA", { timeZone: ZONE });
const formatTime = (value) => new Date(value).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: ZONE });
function formatDay(key) {
  const today = dayKey(Date.now());
  const yesterday = dayKey(Date.now() - 24 * 60 * 60 * 1000);
  if (key === today) return "Today";
  if (key === yesterday) return "Yesterday";
  const date = new Date(`${key}T12:00:00+05:30`);
  return date.toLocaleDateString("en-IN", {
    weekday: "short", day: "numeric", month: "short", timeZone: ZONE,
    ...(key.slice(0, 4) !== today.slice(0, 4) ? { year: "numeric" } : {}),
  });
}
const formatMonth = (value) => /^\d{4}-\d{2}$/.test(value || "")
  ? new Date(`${value}-15T12:00:00+05:30`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: ZONE })
  : value;
const formatDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value || "")
  ? new Date(`${value}T12:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: ZONE })
  : value;
const lower = (text) => text.charAt(0).toLowerCase() + text.slice(1);
const quoted = (text) => `“${text}”`;
const names = (list) => Array.isArray(list) ? list.filter(Boolean).join(", ") : list;

// What happened, after the person's name. Uses the saved details where they say more than the label.
function describe(entry) {
  const d = entry.details || {};
  switch (entry.action) {
    case "tasks.assigned": if (d.title && names(d.to)) return `gave ${names(d.to)} a task: ${quoted(d.title)}`; break;
    case "tasks.deleted": if (d.title) return `deleted the task ${quoted(d.title)}`; break;
    case "tasks.schedule_changed": if (d.person) return `changed ${d.person}'s report schedule`; break;
    case "tasks.review_saved": if (d.person) return `wrote ${d.person}'s month-end review${d.month ? ` for ${formatMonth(d.month)}` : ""}`; break;
    case "tasks.month_exported": if (d.month) return `downloaded the month-end report for ${formatMonth(d.month)}`; break;
    case "tasks.holiday_added": if (d.date) return `added a holiday on ${formatDate(d.date)}${d.note ? ` (${d.note})` : ""}`; break;
    case "hr.candidate_added": if (d.role) return `added a candidate for ${d.role}`; break;
    case "hr.candidate_removed": if (d.role) return `removed a candidate for ${d.role}`; break;
    default: break;
  }
  return lower(entry.label || entry.action);
}

// A folded run says how many, where the action has a natural plural.
const RUN_TEXT = {
  "tasks.assigned": (n) => `gave ${n} tasks`,
  "tasks.deleted": (n) => `deleted ${n} tasks`,
  "user.created": (n) => `added ${n} people`,
  "hr.candidate_added": (n) => `added ${n} candidates`,
  "hr.candidate_updated": (n) => `updated ${n} candidates`,
};

// Folds a run of the same person doing the same thing on the same day into one row.
const RUN = 3;
const inputClass = "w-36 rounded-lg border border-border bg-white px-3 py-1.5 text-sm text-text-primary outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/5";
function groupEntries(entries) {
  const days = [];
  for (const entry of entries) {
    const key = dayKey(entry.createdAt);
    let day = days[days.length - 1];
    if (!day || day.key !== key) { day = { key, rows: [] }; days.push(day); }
    const last = day.rows[day.rows.length - 1];
    if (last && last.items[0].action === entry.action && String(last.items[0].actor || last.items[0].actorName) === String(entry.actor || entry.actorName)) last.items.push(entry);
    else day.rows.push({ items: [entry] });
  }
  // A short run stays as separate rows: folding two rows saves nothing.
  for (const day of days) day.rows = day.rows.flatMap((row) => row.items.length >= RUN ? [row] : row.items.map((item) => ({ items: [item] })));
  return days;
}

function Who({ entry, onPick }) {
  if (!entry.actor) return <span className="font-medium text-text-primary">{entry.actorName || "System"}</span>;
  return <button type="button" className="font-medium text-text-primary underline-offset-2 hover:underline"
    onClick={() => onPick(entry)}>{entry.actorName || "Someone"}</button>;
}

function Row({ row, onPick, showModule }) {
  const [open, setOpen] = useState(false);
  const first = row.items[0];
  const moduleName = showModule && first.module && first.module !== "core" ? MODULE_NAMES[first.module] || first.module : "";
  const meta = <>{moduleName && <span className="shrink-0 text-xs text-text-subtle">{moduleName}</span>}</>;
  if (row.items.length === 1) {
    return <li className="act-row">
      <time dateTime={first.createdAt}>{formatTime(first.createdAt)}</time>
      <p><Who entry={first} onPick={onPick} /> {describe(first)}{first.targetName && <> · <span className="text-text-primary">{first.targetName}</span></>}</p>
      {meta}
    </li>;
  }
  const last = row.items[row.items.length - 1];
  const id = `act-${first._id}`;
  return <li className="act-row">
    <time dateTime={first.createdAt}>{formatTime(last.createdAt) === formatTime(first.createdAt) ? formatTime(first.createdAt) : `${formatTime(last.createdAt)}–${formatTime(first.createdAt)}`}</time>
    <div className="min-w-0">
      <p><Who entry={first} onPick={onPick} /> {RUN_TEXT[first.action] ? RUN_TEXT[first.action](row.items.length) : <>{lower(first.label || first.action)} <span className="text-text-muted">· {row.items.length} times</span></>}{" "}
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((value) => !value)}
          className="ml-1 text-sm text-text-muted underline underline-offset-2 hover:text-text-primary">
          {open ? "Hide" : "Show all"}
        </button>
      </p>
      {open && <ul id={id} className="mt-2 space-y-1 text-sm text-text-body">
        {row.items.map((item) => <li key={item._id} className="flex gap-3">
          <time dateTime={item.createdAt} className="w-16 shrink-0 text-xs tabular-nums text-text-subtle">{formatTime(item.createdAt)}</time>
          <span className="min-w-0">{describe(item)}{item.targetName && <> · {item.targetName}</>}</span>
        </li>)}
      </ul>}
    </div>
    {meta}
  </li>;
}

export default function AdminActivity() {
  const [filters, setFilters] = useState({ module: "", from: "", to: "", actor: "", actorName: "", q: "" });
  const [page, setPage] = useState(1);
  // The search is sent once typing pauses, not on every key.
  const [query, setQuery] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => {
      const q = query.trim();
      setFilters((current) => (current.q === q ? current : { ...current, q }));
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const load = useCallback(() => hubService.getActivity({
    page,
    ...(filters.module ? { module: filters.module } : {}),
    ...(filters.from ? { from: filters.from } : {}),
    ...(filters.to ? { to: filters.to } : {}),
    ...(filters.actor ? { actor: filters.actor } : {}),
    ...(filters.q ? { q: filters.q } : {}),
  }), [filters, page]);
  const filtered = Boolean(filters.module || filters.from || filters.to || filters.actor || filters.q);
  const clearAll = () => { setQuery(""); update({ module: "", from: "", to: "", actor: "", actorName: "", q: "" }); };
  const { data, loading, error } = useAsyncResource(load, { errorMessage: "Unable to load the activity log." });
  const entries = data?.entries || [];
  const days = groupEntries(entries);

  const update = (changes) => { setFilters((current) => ({ ...current, ...changes })); setPage(1); };
  const pickPerson = (entry) => update({ actor: entry.actor, actorName: entry.actorName });

  return <div className="max-w-(--page-read)">
    <PageHeader title="Activity log" description="Changes people made in the hub, kept for 12 months." />

    <div className="dash-filters act-filters">
      <label className="act-search">
        <Search size={15} aria-hidden="true" />
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search people, actions, records" aria-label="Search the activity log" />
      </label>
      <div className="w-52"><CustomSelect compact aria-label="Module" value={filters.module} options={MODULE_OPTIONS} onChange={(module) => update({ module })} /></div>
      <label className="act-filters__date"><span>From</span>
        <DateField value={filters.from} max={filters.to || undefined} onChange={(event) => update({ from: event.target.value })} className={inputClass} />
      </label>
      <label className="act-filters__date"><span>To</span>
        <DateField value={filters.to} min={filters.from || undefined} onChange={(event) => update({ to: event.target.value })} className={inputClass} />
      </label>
      {filters.actor && <span className="act-chip">
        {filters.actorName || "One person"}
        <button type="button" onClick={() => update({ actor: "", actorName: "" })} aria-label={`Show everyone, not only ${filters.actorName || "one person"}`}>
          <X size={14} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </span>}
    </div>

    {error && <p role="alert" className="mt-6 text-sm text-red-700">{error}</p>}
    {loading && <div className="mt-6"><SkeletonTable rows={6} columns={3} label="Loading activity" /></div>}
    {!loading && !error && entries.length === 0 && <p className="mt-6 text-sm text-text-secondary">
      {filtered ? <>Nothing recorded for this search or these filters. <button type="button" className="font-medium text-text-primary underline underline-offset-2" onClick={clearAll}>Clear them</button></> : "Nothing recorded yet."}
    </p>}
    {!loading && data?.total > 0 && filtered && <p className="mt-4 text-sm text-text-secondary" aria-live="polite">{data.total.toLocaleString("en-IN")} {data.total === 1 ? "entry matches" : "entries match"}</p>}

    {days.map((day) => <section key={day.key} className="mt-6" aria-labelledby={`day-${day.key}`}>
      <h2 id={`day-${day.key}`} className="text-sm font-semibold text-text-primary">{formatDay(day.key)}</h2>
      <ol className="dash-panel mt-2 divide-y divide-(--color-border-soft)">
        {day.rows.map((row) => <Row key={row.items[0]._id} row={row} onPick={pickPerson} showModule={!filters.module} />)}
      </ol>
    </section>)}

    {data && data.pages > 1 && <nav className="mt-4 flex items-center justify-between text-sm" aria-label="Activity pages">
      <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((n) => n - 1)}
        className="dashboard-action dashboard-action--secondary">Newer</button>
      <span className="text-text-muted">Page {data.page} of {data.pages}</span>
      <button type="button" disabled={page >= data.pages || loading} onClick={() => setPage((n) => n + 1)}
        className="dashboard-action dashboard-action--secondary">Older</button>
    </nav>}
  </div>;
}
