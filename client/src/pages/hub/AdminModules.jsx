import { useCallback } from "react";
import { RefreshCw } from "lucide-react";
import useAsyncResource from "../../hooks/useAsyncResource";
import hubService from "../../services/hubService";
import { PageHeader, SkeletonRows } from "../../components/dash";

const MB = 1024 * 1024;
const formatMb = (bytes) => `${(bytes / MB).toFixed(bytes < 10 * MB ? 1 : 0)} MB`;
const formatWhen = (value) => value ? new Date(value).toLocaleString("en-IN", {
  day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata",
}) : "";

// A backup older than two days means the nightly job has stopped.
const backupIsStale = (value) => !value || Date.now() - new Date(value).getTime() > 2 * 24 * 60 * 60 * 1000;

function StorageBar({ storage, error }) {
  if (error) return <p className="text-sm text-red-700">{error}</p>;
  if (!storage) return <p className="text-sm text-text-subtle">No database yet</p>;
  const percent = Math.min(100, storage.usedPercent ?? 0);
  const warn = percent >= 80;
  return <div>
    <div className="flex items-baseline justify-between gap-3 text-sm">
      <span className="text-text-primary">{formatMb(storage.usedBytes)} <span className="text-text-subtle">of {formatMb(storage.limitBytes)}</span></span>
      <span className={warn ? "font-medium text-amber-700" : "text-text-muted"}>{percent.toFixed(0)}%</span>
    </div>
    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-muted" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)} aria-label="Storage used">
      <div className={`h-full rounded-full ${warn ? "bg-amber-500" : "bg-zinc-900"}`} style={{ width: `${percent}%` }} />
    </div>
    {warn && <p className="mt-2 text-xs leading-5 text-amber-700">Close to the free tier limit. Archive old data or move this module to its own cluster.</p>}
    {storage.sharedWithCore && <p className="mt-2 text-xs text-text-subtle">Shares the core database</p>}
  </div>;
}

function Backup({ backup }) {
  if (!backup) return <span className="text-text-subtle">No backup recorded</span>;
  if (!backup.ok) return <span className="font-medium text-red-700">Failed {formatWhen(backup.at)}</span>;
  return <span className={backupIsStale(backup.at) ? "font-medium text-amber-700" : "text-text-body"}>
    {formatWhen(backup.at)}{backup.bytes ? ` · ${formatMb(backup.bytes)}` : ""}
  </span>;
}

export default function AdminModules() {
  const load = useCallback(async () => (await hubService.getModuleOverview()).modules || [], []);
  const { data: modules, loading, refreshing, error, reload } = useAsyncResource(load, { initialData: [], errorMessage: "Unable to load modules." });
  const active = modules.filter((module) => module.status === "active");
  const planned = modules.filter((module) => module.status !== "active").sort((a, b) => a.phase - b.phase);

  return <div className="max-w-(--page-read)">
    <PageHeader title="Modules" description="Storage against the 512 MB free tier, and last night's backup."
      actions={<button type="button" onClick={() => reload(true)} disabled={loading || refreshing} className="dashboard-action dashboard-action--secondary">
        <RefreshCw size={15} aria-hidden="true" className={refreshing ? "animate-spin" : undefined} />Refresh
      </button>} />

    {error && <p role="alert" className="mt-6 text-sm text-red-700">{error}</p>}
    {loading && <SkeletonRows rows={3} label="Loading modules" />}

    {active.length > 0 && <section aria-labelledby="live-modules">
      <h2 id="live-modules" className="text-sm font-semibold text-text-primary">Live</h2>
      <ul className="mt-3 space-y-3">
        {active.map((module) => <li key={module.key} className="grid gap-5 rounded-xl border border-border bg-white p-5 md:grid-cols-[1.2fr_1fr_1fr]">
          <div>
            <p className="text-base font-medium text-text-primary">{module.name}</p>
            <p className="mt-1 text-sm leading-6 text-text-muted">{module.description}</p>
            <p className="mt-2 text-xs text-text-subtle">{module.people} {module.people === 1 ? "person" : "people"} with access</p>
          </div>
          <StorageBar storage={module.storage} error={module.storageError} />
          <div className="text-sm">
            <p className="text-xs font-medium text-text-muted">Last backup</p>
            <p className="mt-1"><Backup backup={module.lastBackup} /></p>
          </div>
        </li>)}
      </ul>
    </section>}

    {planned.length > 0 && <section className="mt-10" aria-labelledby="planned-modules">
      <h2 id="planned-modules" className="text-sm font-semibold text-text-primary">Planned</h2>
      <ul className="mt-3 divide-y divide-zinc-100 rounded-xl border border-border bg-white">
        {planned.map((module) => <li key={module.key} className="flex flex-wrap items-baseline justify-between gap-3 px-5 py-4">
          <div className="min-w-0">
            <p className="text-sm font-medium text-text-primary">{module.name}</p>
            <p className="mt-0.5 text-sm text-text-muted">{module.description}</p>
          </div>
          <span className="text-xs text-text-subtle">Phase {module.phase}</span>
        </li>)}
      </ul>
    </section>}
  </div>;
}
