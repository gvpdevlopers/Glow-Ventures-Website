import { useCallback, useState } from "react";
import { atLeast } from "../../utils/hubAccess";
import { Check, Copy, ExternalLink, Loader2, RefreshCw, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import ConfirmDialog from "../../components/ConfirmDialog";
import useAsyncResource from "../../hooks/useAsyncResource";
import hrService from "./hrService";
import { useCopy } from "./editorHooks";
import { formatDateTime } from "./billingShared";
import { SkeletonText } from "../../components/dash/Skeleton";

const messageOf = (error, fallback) => error?.response?.data?.message || fallback;

/**
 * The Google Sheet copy of the billing responses. Anyone in HR sees its state;
 * edit access can copy now; manage access connects, changes or disconnects the sheet.
 */
export default function SheetBackup({ level, onChanged }) {
  const canEdit = atLeast(level, "edit");
  const canManage = atLeast(level, "manage");
  const load = useCallback(() => hrService.getSheetBackup(), []);
  const { data, loading, error, reload, setData } = useAsyncResource(load, { errorMessage: "Couldn't load the backup status." });
  const [editing, setEditing] = useState(false);
  const [link, setLink] = useState("");
  const [linkError, setLinkError] = useState("");
  const [busy, setBusy] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [copied, copy] = useCopy();

  const connect = async (event) => {
    event.preventDefault();
    if (!link.trim()) { setLinkError("Paste the link of the Google Sheet."); return; }
    setBusy("connect");
    setLinkError("");
    try {
      setData(await hrService.connectSheetBackup(link.trim()));
      setEditing(false);
      setLink("");
      toast.success("Connected. Every response is now copied to the sheet.");
      onChanged?.();
    } catch (failure) {
      setLinkError(messageOf(failure, "Couldn't connect the sheet. Try again."));
    } finally {
      setBusy(null);
    }
  };

  const sync = async () => {
    setBusy("sync");
    try {
      setData(await hrService.syncSheetBackup());
      toast.success("The sheet is up to date.");
    } catch (failure) {
      toast.error(messageOf(failure, "Couldn't copy to the sheet. Try again."));
      reload();
    } finally {
      setBusy(null);
    }
  };

  const disconnect = async () => {
    setBusy("disconnect");
    try {
      setData(await hrService.connectSheetBackup(""));
      setConfirming(false);
      toast.success("Disconnected. The sheet keeps what was copied so far.");
    } catch (failure) {
      toast.error(messageOf(failure, "Couldn't disconnect the sheet. Try again."));
    } finally {
      setBusy(null);
    }
  };

  const connected = Boolean(data?.sheetUrl);
  // Not connected: one line, and the steps only once a manager chooses to connect.
  const showForm = canManage && Boolean(data?.account) && editing;

  return <section aria-labelledby="hr-backup-title" className="hr-backup rounded-xl border border-zinc-200 bg-white p-5">
    <div className="flex items-center justify-between gap-3">
      <h2 id="hr-backup-title" className="text-sm font-semibold text-zinc-900">Google Sheet backup</h2>
      {data && <span className="hr-backup__state" data-state={connected ? (data.lastError ? "error" : "on") : "off"}>
        {connected ? (data.lastError ? "Needs attention" : "On") : "Off"}
      </span>}
    </div>

    {loading && !data && <SkeletonText lines={2} label="Loading the backup sheet" className="mt-3" />}
    {error && !data && <p className="mt-3 text-xs text-red-700">{error} <button type="button" className="underline" onClick={() => reload()}>Try again</button></p>}

    {data && connected && <>
      <p className="mt-2 text-xs leading-5 text-zinc-500">
        Every response is copied to the <strong className="font-medium text-zinc-700">{data.tab}</strong> tab a few seconds after it arrives or changes.
      </p>
      <dl className="hr-backup__facts mt-3">
        <div><dt>Last copied</dt><dd>{data.lastSyncedAt ? formatDateTime(data.lastSyncedAt) : "Not yet"}</dd></div>
        {data.rows !== null && <div><dt>Responses</dt><dd>{data.rows}</dd></div>}
      </dl>
      {data.lastError && <p role="alert" className="hr-backup__error mt-3"><TriangleAlert size={14} aria-hidden="true" />{data.lastError}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <a href={data.sheetUrl} target="_blank" rel="noopener" className="dashboard-action dashboard-action--secondary dashboard-action--compact">
          <ExternalLink size={14} aria-hidden="true" />Open sheet<span className="sr-only"> (opens in a new tab)</span>
        </a>
        {canEdit && <button type="button" className="dashboard-action dashboard-action--tertiary dashboard-action--compact" onClick={sync} disabled={Boolean(busy)}>
          {busy === "sync" ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <RefreshCw size={14} aria-hidden="true" />}Copy now
        </button>}
      </div>
      {canManage && !editing && <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-zinc-100 pt-3">
        <button type="button" className="hr-text-button" onClick={() => { setEditing(true); setLinkError(""); }}>Change sheet</button>
        <button type="button" className="hr-text-button hr-text-button--danger" onClick={() => setConfirming(true)}>Disconnect</button>
      </div>}
    </>}

    {data && !connected && !editing && <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <p className="text-xs leading-5 text-zinc-500">
        Keep a copy of every response in a Google Sheet.{" "}
        {!data.account ? "Google access isn't set up on the server yet, so this can't be turned on." : canManage ? "" : "Someone who can manage HR can connect one."}
      </p>
      {canManage && data.account && <button type="button" className="dashboard-action dashboard-action--secondary dashboard-action--compact" onClick={() => { setEditing(true); setLinkError(""); }}>Connect a sheet</button>}
    </div>}

    {data && showForm && <form onSubmit={connect} className="mt-3 space-y-3 border-t border-zinc-100 pt-3" noValidate>
      {data.account && <ol className="hr-backup__steps">
        <li>Create a Google Sheet, or open one you use for backups.</li>
        <li>
          Share it as an <strong className="font-medium text-zinc-800">Editor</strong> with
          <span className="hr-backup__account">
            <code>{data.account}</code>
            <button type="button" className="hr-copy-button" onClick={() => copy(data.account)} aria-label="Copy the email address to share with">
              {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
            </button>
          </span>
        </li>
        <li>Paste the sheet’s link below.</li>
      </ol>}
      <div>
        <label htmlFor="hr-sheet-link" className="text-xs font-medium text-zinc-700">Sheet link</label>
        <input id="hr-sheet-link" type="url" inputMode="url" value={link} onChange={(event) => { setLink(event.target.value); setLinkError(""); }}
          placeholder="https://docs.google.com/spreadsheets/d/…" aria-invalid={linkError ? true : undefined} aria-describedby={linkError ? "hr-sheet-link-error" : undefined}
          className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100" />
        {linkError && <p id="hr-sheet-link-error" className="mt-1.5 text-xs leading-5 text-red-700">{linkError}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="dashboard-action dashboard-action--primary dashboard-action--compact" disabled={Boolean(busy) || !data.account}>
          {busy === "connect" && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}{busy === "connect" ? "Connecting" : connected ? "Use this sheet" : "Connect sheet"}
        </button>
<button type="button" className="dashboard-action dashboard-action--tertiary dashboard-action--compact" onClick={() => { setEditing(false); setLinkError(""); setLink(""); }}>Cancel</button>
      </div>
      <p className="text-xs leading-5 text-zinc-500">Glow Hub writes to a tab called “Billing responses” and keeps it up to date. Changes made in that tab are overwritten.</p>
    </form>}

    <ConfirmDialog open={confirming} title="Disconnect the backup sheet?" destructive loading={busy === "disconnect"}
      description="New and changed responses stop being copied. The sheet keeps everything copied so far, and you can connect it again later."
      confirmLabel="Disconnect" onConfirm={disconnect} onCancel={() => { if (busy !== "disconnect") setConfirming(false); }} />
  </section>;
}
