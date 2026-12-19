import { useCallback } from "react";
import { RefreshCw } from "lucide-react";
import useAsyncResource from "../../hooks/useAsyncResource";
import hubService from "../../services/hubService";

const MB = 1024 * 1024;
const formatMb = (bytes) => `${(bytes / MB).toFixed(bytes < 10 * MB ? 1 : 0)} MB`;
const formatWhen = (value) => value ? new Date(value).toLocaleString("en-IN", {
  day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata",
}) : "";

// A backup older than two days means the nightly job has stopped.
const backupIsStale = (value) => !value || Date.now() - new Date(value).getTime() > 2 * 24 * 60 * 60 * 1000;

function StorageBar({ storage, error }) {
  if (error) return <p className="text-sm text-red-700">{error}</p>;
  if (!storage) return <p className="text-sm text-zinc-400">No database yet</p>;
  const percent = Math.min(100, storage.usedPercent ?? 0);
  const warn = percent >= 80;
  return <div>
    <div className="flex items-baseline justify-between gap-3 text-sm">
      <span className="text-zinc-900">{formatMb(storage.usedBytes)} <span className="text-zinc-400">of {formatMb(storage.limitBytes)}</span></span>
      <span className={warn ? "font-medium text-amber-700" : "text-zinc-500"}>{percent.toFixed(0)}%</span>
    </div>
    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-100" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)} aria-label="Storage used">
      <div className={`h-full rounded-full ${warn ? "bg-amber-500" : "bg-zinc-900"}`} style={{ width: `${percent}%` }} />
    </div>
    {warn && <p className="mt-2 text-xs leading-5 text-amber-700">Close to the free tier limit. Archive old data or move this module to its own cluster.</p>}
    {storage.sharedWithCore && <p className="mt-2 text-xs text-zinc-400">Shares the core database</p>}
  </div>;
}

function Backup({ backup }) {
  if (!backup) return <span className="text-zinc-400">No backup recorded</span>;
  if (!backup.ok) return <span className="font-medium text-red-700">Failed {formatWhen(backup.at)}</span>;
  return <span className={backupIsStale(backup.at) ? "font-medium text-amber-700" : "text-zinc-600"}>
    {formatWhen(backup.at)}{backup.bytes ? ` · ${formatMb(backup.bytes)}` : ""}
  </span>;
}

export default function AdminModules() {
  const load = useCallback(async () => (await hubService.getModuleOverview()).modules || [], []);
  const { data: modules, loading, refreshing, error, reload } = useAsyncResource(load, { initialData: [], errorMessage: "Unable to load modules." });
  const active = modules.filter((module) => module.status === "active");
  const planned = modules.filter((module) => module.status !== "active").sort((a, b) => a.phase - b.phase);

  return <div className="mx-auto max-w-[1100px] animate-fade-up">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-medium tracking-tight text-zinc-900">Modules</h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-500">New modules get their own database; Content shares the core one. Watch storage against the free 512 MB tier and check that last night's backup ran.</p>
      </div>
      <button type="button" onClick={() => reload(true)} disabled={loading || refreshing}
        className="dashboard-action inline-flex min-h-10 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-900 transition hover:bg-zinc-100 disabled:opacity-50">
        <RefreshCw size={15} strokeWidth={1.8} aria-hidden="true" className={refreshing ? "animate-spin" : ""} />
        Refresh
      </button>
    </header>

    {error && <p role="alert" className="mt-6 text-sm text-red-700">{error}</p>}
    {loading && <p role="status" className="mt-6 text-sm text-zinc-500">Loading modules...</p>}

    {active.length > 0 && <section className="mt-8" aria-labelledby="live-modules">
      <h2 id="live-modules" className="text-sm font-semibold text-zinc-900">Live</h2>
      <ul className="mt-3 space-y-3">
        {active.map((module) => <li key={module.key} className="grid gap-5 rounded-2xl border border-zinc-200 bg-white p-5 md:grid-cols-[1.2fr_1fr_1fr]">
          <div>
            <p className="text-base font-medium text-zinc-900">{module.name}</p>
            <p className="mt-1 text-sm leading-6 text-zinc-500">{module.description}</p>
            <p className="mt-2 text-xs text-zinc-400">{module.people} {module.people === 1 ? "person" : "people"} with access</p>
          </div>
          <StorageBar storage={module.storage} error={module.storageError} />
          <div className="text-sm">
            <p className="text-xs font-medium text-zinc-500">Last backup</p>
            <p className="mt-1"><Backup backup={module.lastBackup} /></p>
          </div>
        </li>)}
      </ul>
    </section>}

    {planned.length > 0 && <section className="mt-10" aria-labelledby="planned-modules">
      <h2 id="planned-modules" className="text-sm font-semibold text-zinc-900">Planned</h2>
      <ul className="mt-3 divide-y divide-zinc-100 rounded-2xl border border-zinc-200 bg-white">
        {planned.map((module) => <li key={module.key} className="flex flex-wrap items-baseline justify-between gap-3 px-5 py-4">
          <div className="min-w-0">
            <p className="text-sm font-medium text-zinc-900">{module.name}</p>
            <p className="mt-0.5 text-sm text-zinc-500">{module.description}</p>
          </div>
          <span className="text-xs text-zinc-400">Phase {module.phase}</span>
        </li>)}
      </ul>
    </section>}
  </div>;
}
