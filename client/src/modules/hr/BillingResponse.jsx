import { useCallback, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Check, CircleCheck, CircleDot, ClipboardCopy, Copy, Loader2, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { BackLink, EmptyState, PageHeader, Section, SkeletonRows } from "../../components/dash";
import ConfirmDialog from "../../components/ConfirmDialog";
import RichParagraphs from "../../components/RichParagraphs";
import { useAuth } from "../../context/authSessionContext";
import useAsyncResource from "../../hooks/useAsyncResource";
import { moduleLevel } from "../../utils/hubAccess";
import { describeTaxId } from "../../utils/taxId";
import hrService from "./hrService";
import BillingStatus from "./BillingStatus";
import { Field } from "./editorKit";
import { useCopy, useLeaveWarning } from "./editorHooks";
import { describeDevice, detailsText, formatDateTime, STATUS_LABELS } from "./billingShared";

const messageOf = (error, fallback) => error?.response?.data?.message || fallback;
const INPUT = { email: ["email", "email"], phone: ["tel", "tel"], number: ["text", "decimal"], date: ["date", undefined] };
const MAX = { text: 300, textarea: 2000, address: 1000, email: 254, phone: 20, gstin_pan: 30, number: 20, date: 10, select: 80 };

function AnswerEditor({ field, value, error, onChange }) {
  const id = `hr-answer-${field.id}`;
  if (field.type === "select") {
    return <div>
      <label htmlFor={id} className="text-sm font-medium text-zinc-800">{field.label}</label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)} aria-invalid={error ? true : undefined}
        className="hr-input mt-2 min-h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm text-zinc-900">
        <option value="">Not answered</option>
        {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
        {value && !field.options.includes(value) && <option value={value}>{value}</option>}
      </select>
      {error && <p className="mt-1.5 text-xs text-red-700">{error}</p>}
    </div>;
  }
  const [type, inputMode] = INPUT[field.type] || ["text", undefined];
  return <div data-invalid={error ? true : undefined}>
    <Field id={id} label={field.label} value={value} onChange={onChange} max={MAX[field.type] || 300} required={false}
      multiline={field.type === "textarea" || field.type === "address"} rows={3} type={type} inputMode={inputMode}
      hint={field.removed ? "This question was removed from the form; the answer is kept." : undefined} />
    {error && <p className="mt-1.5 text-xs text-red-700" role="alert">{error}</p>}
  </div>;
}

function DetailRow({ field, response, copied, onCopy }) {
  const value = String(response.answers?.[field.id] ?? "");
  const original = String(response.submitted?.[field.id] ?? "");
  const changed = value !== original;
  const tax = field.type === "gstin_pan" && value ? describeTaxId(value) : null;
  return <div className="hr-detail">
    <dt>
      {field.label}
      {field.removed && <span className="hr-tag">Removed from the form</span>}
    </dt>
    <dd>
      <div className="hr-detail__value">
        <span className={value ? "" : "text-zinc-400"}>{value || "Not answered"}</span>
        {value && <button type="button" className="hr-copy-button" onClick={() => onCopy(value, field.id)} aria-label={`Copy ${field.label}`}>
          {copied === field.id ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
        </button>}
      </div>
      {tax && <p className="hr-detail__note">{[tax.kind, tax.state, tax.holder].filter(Boolean).join(" · ")}{tax.checks ? "" : " · check digit doesn’t match"}</p>}
      {changed && <p className="hr-detail__note"><span className="hr-tag hr-tag--edited">Edited</span> The client sent: {original || "nothing"}</p>}
    </dd>
  </div>;
}

function historyLine(entry) {
  const parts = [];
  if (entry.changes.length) parts.push(`changed ${entry.changes.map((change) => change.label).join(", ")}`);
  if (entry.status) parts.push(`marked it ${STATUS_LABELS[entry.status.to]?.toLowerCase() || entry.status.to}`);
  if (entry.notes) parts.push("updated the notes");
  return parts.join("; ");
}

/** HR > Billing responses > one response. */
export default function BillingResponse() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const level = moduleLevel(user, "hr");
  const canEdit = level === "edit" || level === "manage";
  const canManage = level === "manage";
  const load = useCallback(() => hrService.getBillingResponse(id), [id]);
  const { data: response, error, reload, setData } = useAsyncResource(load, { errorMessage: "Couldn't load this response." });
  const [editing, setEditing] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [notes, setNotes] = useState(null);
  const [busy, setBusy] = useState(null);
  const [conflict, setConflict] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [copied, copy] = useCopy();

  const notesValue = notes ?? response?.notes ?? "";
  const editingDirty = Boolean(editing && response) && response.fields.some((field) => (editing[field.id] ?? "") !== String(response.answers?.[field.id] ?? ""));
  const notesDirty = notes !== null && response && notes !== (response.notes || "");
  useLeaveWarning(canEdit && (editingDirty || notesDirty), "You have unsaved changes to this response. Leave without saving?");

  const save = async (changes, what) => {
    setBusy(what);
    try {
      const updated = await hrService.updateBillingResponse(response.id, response.version, changes);
      setData(updated);
      setConflict(false);
      return updated;
    } catch (failure) {
      const status = failure.response?.status;
      const data = failure.response?.data || {};
      if (status === 409) setConflict(true);
      else if (status === 400 && data.field) setFieldErrors({ [data.field]: data.message });
      else toast.error(messageOf(failure, "Couldn't save. Check your connection and try again."));
      return null;
    } finally {
      setBusy(null);
    }
  };

  const startEditing = () => {
    setEditing(Object.fromEntries(response.fields.map((field) => [field.id, String(response.answers?.[field.id] ?? "")])));
    setFieldErrors({});
  };
  const saveAnswers = async (event) => {
    event.preventDefault();
    if (!editingDirty) { setEditing(null); return; }
    const changed = Object.fromEntries(response.fields.filter((field) => editing[field.id] !== String(response.answers?.[field.id] ?? "")).map((field) => [field.id, editing[field.id]]));
    if (await save({ answers: changed }, "answers")) {
      setEditing(null);
      toast.success("Details saved.");
    }
  };
  const toggleStatus = async () => {
    const next = response.status === "new" ? "reviewed" : "new";
    if (await save({ status: next }, "status")) toast.success(next === "reviewed" ? "Marked as reviewed." : "Marked as new.");
  };
  const saveNotes = async () => {
    if (await save({ notes: notesValue }, "notes")) {
      setNotes(null);
      toast.success("Notes saved.");
    }
  };
  const remove = async () => {
    setBusy("delete");
    try {
      await hrService.deleteBillingResponse(response.id);
      toast.success(`${response.reference} deleted.`);
      navigate("/m/hr/billing", { replace: true });
    } catch (failure) {
      toast.error(messageOf(failure, "Couldn't delete it. Try again."));
      setBusy(null);
    }
  };

  if (error && !response) {
    return <div className="mx-auto max-w-[1100px]">
      <BackLink to="/m/hr/billing">Billing responses</BackLink>
      <div className="mt-6"><EmptyState title="Couldn’t open this response" description={error}
        action={<button type="button" className="dashboard-action dashboard-action--secondary" onClick={() => reload()}>Try again</button>} /></div>
    </div>;
  }
  if (!response) {
    return <div className="mx-auto max-w-[1100px]"><BackLink to="/m/hr/billing">Billing responses</BackLink><div className="mt-6"><SkeletonRows rows={7} label="Loading the response" /></div></div>;
  }

  const record = response.acceptedFrom || {};
  return <div className="mx-auto max-w-[1100px]">
    <BackLink to="/m/hr/billing">Billing responses</BackLink>
    <PageHeader title={response.title || response.reference}
      actions={<>
        <button type="button" className="dashboard-action dashboard-action--secondary" onClick={() => copy(detailsText(response), "all")}>
          {copied === "all" ? <Check size={15} aria-hidden="true" /> : <ClipboardCopy size={15} aria-hidden="true" />}{copied === "all" ? "Copied" : "Copy details"}
        </button>
        {canEdit && <button type="button" className="dashboard-action dashboard-action--primary" onClick={toggleStatus} disabled={Boolean(busy)}>
          {busy === "status" ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : response.status === "new" ? <CircleCheck size={15} aria-hidden="true" /> : <CircleDot size={15} aria-hidden="true" />}
          {response.status === "new" ? "Mark as reviewed" : "Mark as new"}
        </button>}
      </>}>
      <div className="dash-badges">
        <span className="hr-reference">{response.reference}</span>
        <BillingStatus status={response.status} />
        <span className="text-xs text-zinc-500">Sent {formatDateTime(response.createdAt)}</span>
      </div>
    </PageHeader>

    {conflict && <div role="alert" className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
      <p className="font-medium">Someone else changed this response while you had it open.</p>
      <button type="button" className="dashboard-action dashboard-action--secondary mt-3" onClick={() => { setConflict(false); setEditing(null); setNotes(null); reload(); }}>Load the latest version</button>
    </div>}

    <div className="hr-layout hr-layout--detail">
      <div className="hr-form">
        <Section title="Details" note={response.edited ? `Edited${response.editedBy ? ` by ${response.editedBy}` : ""}${response.editedAt ? ` on ${formatDateTime(response.editedAt)}` : ""}.` : "As the client sent them."}
          actions={canEdit && !editing && <button type="button" className="dashboard-action dashboard-action--secondary dashboard-action--compact" onClick={startEditing}><Pencil size={14} aria-hidden="true" />Edit</button>}>
          {!editing && <dl className="hr-details">
            {response.fields.map((field) => <DetailRow key={field.id} field={field} response={response} copied={copied} onCopy={copy} />)}
          </dl>}
          {editing && <form onSubmit={saveAnswers} className="space-y-5" aria-label="Edit details">
            {response.fields.map((field) => <AnswerEditor key={field.id} field={field} value={editing[field.id] ?? ""} error={fieldErrors[field.id]}
              onChange={(value) => { setEditing((current) => ({ ...current, [field.id]: value })); setFieldErrors({}); }} />)}
            <p className="text-xs leading-5 text-zinc-500">What the client first sent stays in the record, next to your changes.</p>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="dashboard-action dashboard-action--primary" disabled={Boolean(busy)}>
                {busy === "answers" && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}{busy === "answers" ? "Saving" : "Save details"}
              </button>
              <button type="button" className="dashboard-action dashboard-action--secondary" disabled={Boolean(busy)} onClick={() => { setEditing(null); setFieldErrors({}); }}>Cancel</button>
            </div>
          </form>}
        </Section>

        <Section title="Notes" note="Only people with HR access see these.">
          {canEdit ? <div>
            <label htmlFor="hr-response-notes" className="sr-only">Notes</label>
            <textarea id="hr-response-notes" value={notesValue} onChange={(event) => setNotes(event.target.value)} maxLength={2000} rows={3}
              placeholder="For example: invoice sent on 24 Dec."
              className="hr-input hr-input--grow w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm leading-6 text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100" />
            {notesDirty && <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className="dashboard-action dashboard-action--primary dashboard-action--compact" onClick={saveNotes} disabled={Boolean(busy)}>
                {busy === "notes" && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}Save notes
              </button>
              <button type="button" className="dashboard-action dashboard-action--tertiary dashboard-action--compact" onClick={() => setNotes(null)}>Cancel</button>
            </div>}
          </div> : <p className="whitespace-pre-line text-sm leading-6 text-zinc-700">{response.notes || "No notes."}</p>}
        </Section>

        {response.history.length > 0 && <Section title="History">
          <ol className="hr-history">
            {response.history.map((entry, index) => <li key={index}>
              <p><strong>{entry.by || "Someone"}</strong> {historyLine(entry)}.</p>
              {entry.changes.map((change) => <p key={change.field} className="hr-history__change">
                {change.label}: <del>{change.from || "empty"}</del> → <ins>{change.to || "empty"}</ins>
              </p>)}
              <p className="hr-history__when">{formatDateTime(entry.at)}</p>
            </li>)}
          </ol>
        </Section>}
      </div>

      <aside className="hr-aside">
        <section aria-labelledby="hr-record-title" className="rounded-xl border border-zinc-200 bg-white p-5">
          <h2 id="hr-record-title" className="text-sm font-semibold text-zinc-900">Acceptance record</h2>
          <p className="mt-1 text-xs leading-5 text-zinc-500">The client ticked the agreement box and sent the form.</p>
          <dl className="hr-backup__facts mt-3">
            <div><dt>Accepted on</dt><dd>{formatDateTime(response.acceptedAt)} IST</dd></div>
            {response.agreement && <div><dt>Terms version</dt><dd>{response.agreement.revision || "First version"}</dd></div>}
            {record.ip && <div><dt>IP address</dt><dd className="break-all">{record.ip}</dd></div>}
            {record.userAgent && <div><dt>Browser</dt><dd title={record.userAgent}>{describeDevice(record.userAgent)}</dd></div>}
          </dl>
          {response.agreement && <details className="hr-agreement mt-4">
            <summary>Terms the client accepted</summary>
            <div className="hr-agreement__body">
              <ol>
                {response.agreement.terms.map((term, index) => <li key={index}>
                  <p className="hr-agreement__title">{index + 1}. {term.title}</p>
                  <RichParagraphs text={term.body} />
                </li>)}
              </ol>
              <p className="hr-agreement__title">Declaration</p>
              <RichParagraphs text={response.agreement.declaration} />
              <p className="hr-agreement__consent"><Check size={14} aria-hidden="true" />{response.agreement.consent}</p>
            </div>
          </details>}
        </section>

        {canManage && <section aria-labelledby="hr-danger-title" className="rounded-xl border border-zinc-200 bg-white p-5">
          <h2 id="hr-danger-title" className="text-sm font-semibold text-zinc-900">Delete this response</h2>
          <p className="mt-1 text-xs leading-5 text-zinc-500">It is removed from Glow Hub, and from the sheet backup on its next copy.</p>
          <button type="button" className="dashboard-action dashboard-action--destructive dashboard-action--compact mt-3" onClick={() => setDeleting(true)} disabled={Boolean(busy)}>
            <Trash2 size={14} aria-hidden="true" />Delete
          </button>
        </section>}
      </aside>
    </div>

    <ConfirmDialog open={deleting} destructive loading={busy === "delete"} title={`Delete ${response.reference}?`}
      description="The details and the record of the client’s acceptance are removed for good. Download the Excel file first if you may need them."
      confirmLabel="Delete response" onConfirm={remove} onCancel={() => { if (busy !== "delete") setDeleting(false); }} />
  </div>;
}
