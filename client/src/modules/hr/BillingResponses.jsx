import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowRight, ArrowUp, Clock3, Download, Loader2, Search, X } from "lucide-react";
import { toast } from "sonner";
import { CompactBand, EmptyState, RefreshButton, SkeletonRows } from "../../components/dash";
import ModuleState from "../../components/dash/ModuleState";
import { useAuth } from "../../context/authSessionContext";
import useAsyncResource from "../../hooks/useAsyncResource";
import { moduleLevel } from "../../utils/hubAccess";
import hrService from "./hrService";
import SheetBackup from "./SheetBackup";
import { formatDateTime, STATUS_LABELS } from "./billingShared";

const TABS = [{ value: "all", label: "All responses" }, { value: "new", label: "Needs review" }, { value: "reviewed", label: "Reviewed" }];
const REVIEW_LABEL = { new: "Needs review", reviewed: "Reviewed" };
const messageOf = (error, fallback) => error?.response?.data?.message || fallback;
const shortDate = (value) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" }).format(new Date(value));
const dayOf = (value) => new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(value));
const DETAIL_FIELDS = 6;
// Up to this many responses fit on one screen, so search and dates stay out of the way.
const SMALL_LIST = 8;

function ReviewTag({ status }) {
  return <span className="hr-review-tag" data-status={status}>{REVIEW_LABEL[status] || STATUS_LABELS[status] || status}</span>;
}

function historyLine(entry) {
  const parts = [];
  if (entry.changes.length) parts.push(`changed ${entry.changes.map((change) => change.label).join(", ")}`);
  if (entry.status) parts.push(entry.status.to === "reviewed" ? "marked it reviewed" : "marked it as needing review");
  if (entry.notes) parts.push("updated the notes");
  const text = parts.join("; ");
  return `${entry.by || "Someone"} ${text}`;
}

/** The chosen response: its answers, notes, and what happened to it. Full editing stays on its own page. */
function ResponseDetail({ summary, canEdit, onChanged, onClose }) {
  const load = useCallback(() => hrService.getBillingResponse(summary.id), [summary.id]);
  const { data: response, error, reload, setData } = useAsyncResource(load, { errorMessage: "Couldn't load this response." });
  const [notes, setNotes] = useState(null);
  const [busy, setBusy] = useState(null);
  // A change made elsewhere (the list's version moved on) loads the response again.
  useEffect(() => { if (response && summary.version !== response.version) reload(true); }, [summary.version]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (changes, what) => {
    setBusy(what);
    try {
      const updated = await hrService.updateBillingResponse(response.id, response.version, changes);
      setData(updated);
      onChanged(updated);
      return updated;
    } catch (failure) {
      toast.error(messageOf(failure, "Couldn't save. Check your connection and try again."));
      if (failure?.response?.status === 409) reload(true);
      return null;
    } finally { setBusy(null); }
  };
  const notesValue = notes ?? response?.notes ?? "";
  const notesDirty = notes !== null && response && notes !== (response.notes || "");

  return <aside className="hr-split__detail" aria-labelledby="hr-response-title">
    <div className="hr-split__detail-head">
      <h2 id="hr-response-title">{summary.reference}</h2>
      <ReviewTag status={response?.status || summary.status} />
      <div className="hr-split__detail-actions">
        {canEdit && response && <button type="button" className={response.status === "new" ? "hr-primary" : "hr-secondary"} disabled={Boolean(busy)}
          onClick={async () => { const next = response.status === "new" ? "reviewed" : "new"; if (await save({ status: next }, "status")) toast.success(next === "reviewed" ? "Marked reviewed." : "Marked as needing review."); }}>
          {busy === "status" ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : null}{response.status === "new" ? "Mark reviewed" : "Mark as needing review"}</button>}
        <button type="button" className="hr-icon-button" aria-label="Close" onClick={onClose}><X size={16} aria-hidden="true" /></button>
      </div>
    </div>
    {error && !response && <ModuleState compact what="this response" detail={error} onRetry={() => reload()} />}
    {!response && !error && <SkeletonRows rows={5} label="Loading the response" />}
    {response && <>
      <dl className="hr-split__facts">
        {response.fields.filter((field) => String(response.answers?.[field.id] ?? "").trim()).slice(0, DETAIL_FIELDS).map((field) => <div key={field.id}>
          <dt>{field.label}</dt><dd>{String(response.answers[field.id])}</dd>
        </div>)}
        <div><dt>Submitted on</dt><dd>{formatDateTime(response.createdAt)}</dd></div>
      </dl>
      <div className="hr-split__section">
        <label htmlFor="hr-response-notes"><h3>Notes</h3></label>
        <textarea id="hr-response-notes" className="hr-control" rows={3} value={notesValue} readOnly={!canEdit} maxLength={2000}
          placeholder={canEdit ? "Add a note for the team" : "No notes"} onChange={(event) => setNotes(event.target.value)} />
        {canEdit && notesDirty && <div className="hr-split__notes-actions">
          <button type="button" className="hr-secondary" onClick={() => setNotes(null)} disabled={busy === "notes"}>Discard</button>
          <button type="button" className="hr-primary" disabled={busy === "notes"} onClick={async () => { if (await save({ notes: notesValue }, "notes")) { setNotes(null); toast.success("Notes saved."); } }}>{busy === "notes" ? "Saving…" : "Save notes"}</button>
        </div>}
      </div>
      <div className="hr-split__section">
        <h3>Activity</h3>
        <ul className="hr-split__activity">
          {response.history.map((entry, index) => <li key={`${entry.at}-${index}`}><Clock3 size={15} aria-hidden="true" /><span>{historyLine(entry)}</span><span className="hr-dot-sep" aria-hidden="true">•</span><span>{formatDateTime(entry.at)}</span></li>)}
          <li><Clock3 size={15} aria-hidden="true" /><span>Submitted through the billing form</span><span className="hr-dot-sep" aria-hidden="true">•</span><span>{formatDateTime(response.createdAt)}</span></li>
        </ul>
      </div>
      <Link to={`/m/hr/billing/${response.id}`} className="hr-split__more">{canEdit ? "Open the full response to edit answers" : "Open the full response"}<ArrowRight size={15} aria-hidden="true" /></Link>
    </>}
  </aside>;
}

/** HR > Billing responses: what clients sent through the billing form. */
export default function BillingResponses() {
  const { user } = useAuth();
  const level = moduleLevel(user, "hr");
  const canEdit = level === "edit" || level === "manage";
  const load = useCallback(() => hrService.getBillingResponses(), []);
  const { data, loading, error, reload, setData } = useAsyncResource(load, { errorMessage: "Couldn't load the billing responses." });
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [newestFirst, setNewestFirst] = useState(true);
  const [selected, setSelected] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const search = useDeferredValue(query.trim().toLowerCase());

  const responses = useMemo(() => data?.responses || [], [data]);
  const counts = useMemo(() => ({
    all: responses.length,
    new: responses.filter((response) => response.status === "new").length,
    reviewed: responses.filter((response) => response.status === "reviewed").length,
  }), [responses]);
  const shown = useMemo(() => {
    const list = responses.filter((response) => {
      if (tab !== "all" && response.status !== tab) return false;
      const day = dayOf(response.createdAt);
      if (from && day < from) return false;
      if (to && day > to) return false;
      if (!search) return true;
      return [response.reference, response.title, response.notes, ...Object.values(response.answers || {})].some((value) => String(value || "").toLowerCase().includes(search));
    });
    return newestFirst ? list : list.slice().reverse();
  }, [responses, tab, from, to, search, newestFirst]);
  const current = responses.find((response) => response.id === selected) || null;

  const download = async () => {
    setDownloading(true);
    try { await hrService.downloadBillingResponses(); }
    catch { toast.error("Couldn't download the file. Try again."); }
    finally { setDownloading(false); }
  };
  const changed = (updated) => setData((old) => ({ ...old, responses: old.responses.map((response) => response.id === updated.id ? { ...response, status: updated.status, notes: updated.notes, version: updated.version, answers: updated.answers, title: updated.title } : response) }));
  const filtered = Boolean(search) || Boolean(from) || Boolean(to);

  return <div className="hr-page">
    <CompactBand start title="Billing responses" line="Review incoming billing submissions."
      actions={<>
        <RefreshButton auto={false} onClick={() => reload(true)} busy={loading && Boolean(data)} />
        <button type="button" className="hr-secondary" onClick={download} disabled={downloading || !responses.length}>
          {downloading ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Download size={16} aria-hidden="true" />}Export
        </button>
      </>} />

    {error && !data && <ModuleState compact what="the billing responses" detail={error} onRetry={() => reload()} />}

    {responses.length > 0 && <div className="hr-tabs" role="tablist" aria-label="Responses by status">
      {TABS.filter((item) => item.value === "all" || tab === item.value || counts[item.value] > 0).map((item) => <button key={item.value} type="button" role="tab" aria-selected={tab === item.value} onClick={() => setTab(item.value)}>
        {item.label}<span>{loading && !data ? "–" : counts[item.value]}</span>
      </button>)}
    </div>}

    <div className={`hr-split${current ? " has-detail" : ""}`}>
      <section className="hr-split__list" aria-label="Responses">
        {(responses.length > SMALL_LIST || filtered) && <div className="hr-split__filters">
          <div className="hr-searchbox">
            <Search size={16} aria-hidden="true" />
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search reference, company, or email" aria-label="Search responses" />
          </div>
          <div className="hr-daterange">
            <input type="date" aria-label="From date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} />
            <span aria-hidden="true">–</span>
            <input type="date" aria-label="To date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} />
          </div>
        </div>}

        {loading && !data && <div className="p-4"><SkeletonRows rows={5} label="Loading responses" /></div>}
        {data && !responses.length && <div className="p-6"><EmptyState title="No responses yet"
          description="Share the billing form link with clients. What they send shows up here." action={<Link to="/m/hr/billing-form" className="hr-secondary">Get the form link</Link>} /></div>}
        {data && responses.length > 0 && !shown.length && <div className="p-6"><EmptyState title="Nothing matches"
          description={filtered ? "No response fits this search or these dates." : "No responses with this status."}
          action={<button type="button" className="hr-secondary" onClick={() => { setQuery(""); setFrom(""); setTo(""); setTab("all"); }}>Show all</button>} /></div>}

        {shown.length > 0 && <div className="hr-table-wrap">
          <table className="hr-table">
            <thead><tr>
              <th scope="col">Reference</th><th scope="col">Company</th>
              <th scope="col" aria-sort={newestFirst ? "descending" : "ascending"}><button type="button" className="hr-sort" onClick={() => setNewestFirst((value) => !value)}>
                Received{newestFirst ? <ArrowDown size={15} aria-hidden="true" /> : <ArrowUp size={15} aria-hidden="true" />}<span className="sr-only">{newestFirst ? ", newest first" : ", oldest first"}</span></button></th>
              <th scope="col">Status</th>
            </tr></thead>
            <tbody>{shown.map((response) => <tr key={response.id} className={response.id === selected ? "is-selected" : undefined} onClick={() => setSelected(response.id)}>
              <td><button type="button" className="hr-ref" aria-pressed={response.id === selected} onClick={(event) => { event.stopPropagation(); setSelected(response.id); }}>{response.reference}</button></td>
              <td className="hr-ellipsis">{response.title || <span className="hr-muted">No name given</span>}</td>
              <td className="hr-nowrap" title={formatDateTime(response.createdAt)}>{shortDate(response.createdAt)}</td>
              <td><ReviewTag status={response.status} /></td>
            </tr>)}</tbody>
          </table>
        </div>}
        {shown.length > 0 && shown.length < responses.length && <p className="hr-count">Showing {shown.length} of {responses.length}</p>}
      </section>

      {current && <ResponseDetail key={current.id} summary={current} canEdit={canEdit} onChanged={changed} onClose={() => setSelected(null)} />}
    </div>

    <div className="hr-backup-row"><SheetBackup level={level} /></div>
  </div>;
}
