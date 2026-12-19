import { useCallback, useState } from "react";
import { X } from "lucide-react";
import CustomSelect from "../../components/CustomSelect";
import useAsyncResource from "../../hooks/useAsyncResource";
import hubService from "../../services/hubService";

const MODULE_OPTIONS = [
  { value: "", label: "All modules" },
  { value: "core", label: "Hub (people and access)" },
  { value: "content", label: "Content Manager" },
];

const formatWhen = (value) => new Date(value).toLocaleString("en-IN", {
  day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata",
});

const inputClass = "w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/5";

export default function AdminActivity() {
  const [filters, setFilters] = useState({ module: "", from: "", to: "", actor: "", actorName: "" });
  const [page, setPage] = useState(1);

  const load = useCallback(() => hubService.getActivity({
    page,
    ...(filters.module ? { module: filters.module } : {}),
    ...(filters.from ? { from: filters.from } : {}),
    ...(filters.to ? { to: filters.to } : {}),
    ...(filters.actor ? { actor: filters.actor } : {}),
  }), [filters, page]);
  const { data, loading, error } = useAsyncResource(load, { errorMessage: "Unable to load the activity log." });
  const entries = data?.entries || [];

  const update = (changes) => { setFilters((current) => ({ ...current, ...changes })); setPage(1); };

  return <div className="mx-auto max-w-[1100px] animate-fade-up">
    <header>
      <h1 className="text-3xl font-medium tracking-tight text-zinc-900">Activity log</h1>
      <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-500">Who changed accounts, access and settings, and when. Entries are kept for 12 months.</p>
    </header>

    <div className="mt-6 grid gap-3 rounded-2xl border border-zinc-200 bg-white p-4 sm:grid-cols-3">
      <div>
        <span className="mb-1.5 block text-xs font-medium text-zinc-500">Module</span>
        <CustomSelect compact aria-label="Module" value={filters.module} options={MODULE_OPTIONS} onChange={(module) => update({ module })} />
      </div>
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-zinc-500">From</span>
        <input type="date" value={filters.from} max={filters.to || undefined} onChange={(event) => update({ from: event.target.value })} className={inputClass} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-zinc-500">To</span>
        <input type="date" value={filters.to} min={filters.from || undefined} onChange={(event) => update({ to: event.target.value })} className={inputClass} />
      </label>
      {filters.actor && <p className="flex items-center gap-2 text-sm text-zinc-600 sm:col-span-3">
        Showing changes by <span className="font-medium text-zinc-900">{filters.actorName || "one person"}</span>
        <button type="button" onClick={() => update({ actor: "", actorName: "" })} aria-label="Show everyone"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900">
          <X size={14} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </p>}
    </div>

    {error && <p role="alert" className="mt-6 text-sm text-red-700">{error}</p>}
    {loading && <p role="status" className="mt-6 text-sm text-zinc-500">Loading activity...</p>}
    {!loading && !error && entries.length === 0 && <p className="mt-6 text-sm text-zinc-500">Nothing recorded for these filters.</p>}

    {entries.length > 0 && <ol className="mt-6 divide-y divide-zinc-100 rounded-2xl border border-zinc-200 bg-white">
      {entries.map((entry) => <li key={entry._id} className="grid gap-1 px-5 py-4 sm:grid-cols-[180px_1fr] sm:gap-6">
        <time dateTime={entry.createdAt} className="text-xs tabular-nums text-zinc-400 sm:pt-0.5">{formatWhen(entry.createdAt)}</time>
        <p className="text-sm leading-6 text-zinc-600">
          {entry.actor
            ? <button type="button" className="font-medium text-zinc-900 underline-offset-2 hover:underline"
              onClick={() => update({ actor: entry.actor, actorName: entry.actorName })}>{entry.actorName || "Someone"}</button>
            : <span className="font-medium text-zinc-900">{entry.actorName || "System"}</span>}
          {" "}{entry.label.charAt(0).toLowerCase() + entry.label.slice(1)}
          {entry.targetName && <> · <span className="text-zinc-900">{entry.targetName}</span></>}
          {entry.module && entry.module !== "core" && <span className="ml-2 rounded-full border border-zinc-200 px-2 py-0.5 text-[11px] text-zinc-500">{entry.module}</span>}
        </p>
      </li>)}
    </ol>}

    {data && data.pages > 1 && <nav className="mt-4 flex items-center justify-between text-sm" aria-label="Activity pages">
      <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((n) => n - 1)}
        className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-40">Newer</button>
      <span className="text-zinc-500">Page {data.page} of {data.pages}</span>
      <button type="button" disabled={page >= data.pages || loading} onClick={() => setPage((n) => n + 1)}
        className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-40">Older</button>
    </nav>}
  </div>;
}
