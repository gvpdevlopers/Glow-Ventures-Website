import { useCallback } from "react";
import { RefreshCw } from "lucide-react";
import useAsyncResource from "../../hooks/useAsyncResource";
import hubService from "../../services/hubService";
import { PageHeader, SkeletonRows, Panel } from "../../components/dash";

const MB = 1024 * 1024;
const formatMb = (bytes) => bytes > 0 && bytes < 0.05 * MB ? "under 0.1 MB" : `${(bytes / MB).toFixed(bytes < 10 * MB ? 1 : 0)} MB`;
const formatWhen = (value) => value ? new Date(value).toLocaleString("en-IN", {
  day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata",
}) : "";

// A backup older than two days means the nightly job has stopped.
const backupIsStale = (value) => !value || Date.now() - new Date(value).getTime() > 2 * 24 * 60 * 60 * 1000;

function Meter({ storage }) {
  const percent = Math.min(100, storage.usedPercent ?? 0);
  const warn = percent >= 80;
  return <div className="min-w-40">
    <div className="flex items-baseline justify-between gap-3 text-sm tabular-nums">
      <span className="text-text-primary">{formatMb(storage.usedBytes)} <span className="text-text-subtle">of {formatMb(storage.limitBytes)}</span></span>
      <span className={warn ? "font-medium text-amber-700" : "text-text-muted"}>{percent.toFixed(0)}%</span>
    </div>
    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-muted" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)} aria-label="Storage used">
      <div className={`h-full rounded-full ${warn ? "bg-amber-500" : "bg-zinc-900"}`} style={{ width: `${percent}%` }} />
    </div>
  </div>;
}

function Storage({ module }) {
  if (module.storageError) return <span className="text-sm text-red-700">{module.storageError}</span>;
  if (!module.storage) return <span className="text-sm text-text-subtle">No database yet</span>;
  if (module.storage.sharedWithCore) return <span className="text-sm text-text-subtle">In the core database</span>;
  return <Meter storage={module.storage} />;
}

// One line for the whole page: the nightly job backs every database up at the same time.
function BackupLine({ finishedAt, state, modules, offsite }) {
  const failed = modules.filter((module) => module.lastBackup && !module.lastBackup.ok);
  // No status file: the nightly job has never written one here (not set up, or not run yet). A file
  // that can't be read is a different problem. Neither is shown as a backup that worked.
  if (state === "unreadable") return <p className="text-sm font-medium text-red-700">The backup status file couldn't be read, so the last backup isn't known. Check the nightly backup job on the server.</p>;
  if (!finishedAt) return <p className="text-sm text-amber-700">No backup recorded on this server. The nightly backup job hasn't written a status yet, so it may not be set up here.</p>;
  const stale = backupIsStale(finishedAt);
  return <p className="text-sm text-text-muted">
    Last backup <span className={stale ? "font-medium text-amber-700" : "text-text-primary"}>{formatWhen(finishedAt)}</span>
    {stale && " · older than two days"}
    {failed.length > 0 && <span className="font-medium text-red-700"> · failed for {failed.map((module) => module.name).join(", ")}</span>}
    {/* The copy kept away from this server, so a lost server doesn't take the backups with it. */}
    {offsite?.ok && <> · copied off-site to Backblaze B2</>}
    {offsite && !offsite.ok && <span className="font-medium text-red-700"> · the off-site copy failed</span>}
    {!offsite && <span className="text-amber-700"> · kept on this server only</span>}
  </p>;
}

export default function AdminModules() {
  const load = useCallback(() => hubService.getModuleOverview(), []);
  const { data, loading, refreshing, error, reload } = useAsyncResource(load, { initialData: null, errorMessage: "Unable to load modules." });
  const modules = data?.modules || [];
  const active = modules.filter((module) => module.status === "active");
  const planned = modules.filter((module) => module.status !== "active").sort((a, b) => a.phase - b.phase);
  // Modules without their own database all report the core database's usage.
  const core = active.find((module) => module.storage?.sharedWithCore)?.storage;

  return <div className="max-w-(--page-read)">
    <PageHeader title="Modules" description="Storage against the 512 MB free tier, and the nightly backup."
      actions={<button type="button" onClick={() => reload(true)} disabled={loading || refreshing} className="dashboard-action dashboard-action--secondary">
        <RefreshCw size={15} aria-hidden="true" className={refreshing ? "animate-spin" : undefined} />Refresh
      </button>} />

    {error && <p role="alert" className="mt-6 text-sm text-red-700">{error}</p>}
    {loading && <SkeletonRows rows={3} label="Loading modules" />}

    {active.length > 0 && <section aria-labelledby="live-modules">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="live-modules" className="text-sm font-semibold text-text-primary">Live</h2>
        <BackupLine finishedAt={data?.backupFinishedAt} state={data?.backupState} modules={active} offsite={data?.backupOffsite} />
      </div>
      <Panel className="mt-3">
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Live modules">
          <table className="dash-table">
            <thead><tr><th scope="col">Module</th><th scope="col" className="text-right">People</th><th scope="col">Storage</th></tr></thead>
            <tbody>
              {active.map((module) => <tr key={module.key}>
                <td>
                  <p className="font-medium text-text-primary">{module.name}</p>
                  <p className="mt-0.5 text-xs text-text-muted">{module.description}</p>
                </td>
                <td className="text-right">{module.people}</td>
                <td><Storage module={module} /></td>
              </tr>)}
              {core && <tr>
                <td>
                  <p className="font-medium text-text-primary">Core database</p>
                  <p className="mt-0.5 text-xs text-text-muted">People, access and the modules that share it</p>
                </td>
                <td className="text-right text-text-subtle">—</td>
                <td><Meter storage={core} /></td>
              </tr>}
            </tbody>
          </table>
        </div>
      </Panel>
      {active.some((module) => (module.storage?.usedPercent ?? 0) >= 80) &&
        <p className="mt-3 text-xs leading-5 text-amber-700">A database is close to the free tier limit. Archive old data or move that module to its own cluster.</p>}
    </section>}

    {planned.length > 0 && <section className="mt-10" aria-labelledby="planned-modules">
      <h2 id="planned-modules" className="text-sm font-semibold text-text-primary">Planned</h2>
      <ul className="mt-3 space-y-2 text-sm">
        {planned.map((module) => <li key={module.key} className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-medium text-text-primary">{module.name}</span>
          <span className="text-text-muted">{module.description}</span>
        </li>)}
      </ul>
    </section>}
  </div>;
}
