import { useEffect, useRef, useState } from "react";
import { Archive, RotateCcw, Trash2, X } from "lucide-react";
import API from "../services/api";

// A selection always represents whole user records, including both profiles.
// Deleting needs manage access (the server checks too); archiving can be undone.
export default function QuoraBulkActions({ selected, onCompleted, onClear, showRestore = false, canDelete = false }) {
  const [action, setAction] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const dialog = useRef(null);
  useEffect(() => { if (action) dialog.current?.showModal(); }, [action]);
  const activeCount = selected.filter(account => !account.archivedAt).length;
  const archivedCount = selected.length - activeCount;
  const labels = { archive: "Move to archive", restore: "Restore to Quora accounts", delete: "Delete selected" };
  const description = action === "archive"
    ? "The selected User IDs and both profiles will leave the active Quora list and will no longer be eligible for CTR verification. Their details, baselines and history remain in the archive."
    : action === "restore"
      ? "The selected User IDs and both profiles will return to the active Quora list. Existing baselines and history are retained. Review the baselines before verification: changes made while archived could otherwise be counted as new activity. A User ID already in use must be resolved before restoring."
      : "The selected User IDs and both profiles will be removed from the archive and active Quora list for everyone. Records and historical data are retained in the database, but are hidden from the application.";
  const submit = async event => {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const { data } = await API.post("/quora-accounts/bulk", { action, ids: selected.map(account => account._id), ...(action === "archive" && reason.trim() ? { reason: reason.trim() } : {}) });
      setAction(null); setReason(""); onClear(); await onCompleted(); setMessage(data.message || "Accounts updated.");
    } catch (err) { setError(err.response?.data?.message || "Unable to complete the action. Please try again."); }
    finally { setBusy(false); }
  };
  return <>
    <div className="quora-bulk-bar" aria-live="polite">
      <span><strong>{selected.length}</strong> User {selected.length === 1 ? "ID" : "IDs"} selected <small>(each includes both profiles)</small></span>
      <div className="employee-account-actions quora-bulk-buttons">
        <button type="button" disabled={!selected.length || !!archivedCount} onClick={() => { setError(""); setMessage(""); setAction("archive"); }}><Archive size={15} /> Move to archive</button>
        {showRestore && <button type="button" disabled={!selected.length || !!activeCount} onClick={() => { setError(""); setAction("restore"); }}><RotateCcw size={15} /> Restore</button>}
        {canDelete && <button type="button" className="employee-account-delete" disabled={!selected.length} onClick={() => { setError(""); setAction("delete"); }}><Trash2 size={15} /> Delete</button>}
        {selected.length > 0 && <button type="button" onClick={onClear}>Clear</button>}
      </div>
    </div>
    {message && <p role="status" className="employee-inline-success">{message}</p>}
    {action && <dialog ref={dialog} className="reset-dialog" onCancel={event => { event.preventDefault(); if (!busy) setAction(null); }}>
      <form onSubmit={submit}><div className="reset-dialog-header"><span className="reset-dialog-icon">{action === "delete" ? <Trash2 size={20} /> : <Archive size={20} />}</span><button type="button" className="icon-button" onClick={() => setAction(null)} disabled={busy} aria-label="Close"><X size={18} /></button></div>
        <h2>{labels[action]}?</h2><p>{description}</p><p><strong>{selected.length} User {selected.length === 1 ? "ID" : "IDs"} selected.</strong> This applies to the whole User ID, including both profiles.</p>
        {action === "archive" && <label className="quora-archive-reason">Reason or note (optional)<input value={reason} onChange={event => setReason(event.target.value)} maxLength={500} placeholder="For example, blocked" /></label>}
        {error && <p role="alert" className="reset-error">{error}</p>}
        <div className="reset-dialog-actions"><button type="button" disabled={busy} onClick={() => setAction(null)}>Cancel</button><button type="submit" disabled={busy}>{busy ? "Please wait…" : labels[action]}</button></div>
      </form>
    </dialog>}
  </>;
}
