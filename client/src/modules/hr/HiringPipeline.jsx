import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { ChevronRight, Columns2, List, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { CompactBand, EmptyState, RefreshButton, SidePanel, SkeletonRows } from "../../components/dash";
import ConfirmDialog from "../../components/ConfirmDialog";
import ModuleState from "../../components/dash/ModuleState";
import { useAuth } from "../../context/authSessionContext";
import useAsyncResource from "../../hooks/useAsyncResource";
import { moduleLevel } from "../../utils/hubAccess";
import hrService from "./hrService";

// HR > Hiring process: the candidates HR is talking to, the stage each one is at,
// what happens next, and what changed. The website's hiring process page is edited
// under Careers page.

const STAGES = [
  { id: "screening", label: "Screening" },
  { id: "interview", label: "Interview" },
  { id: "offer", label: "Offer" },
  { id: "hired", label: "Hired" },
  { id: "closed", label: "Not moving forward" },
];
const STAGE_LABEL = Object.fromEntries(STAGES.map((stage) => [stage.id, stage.label]));
const STRIP = ["screening", "interview", "offer", "hired"];
const messageOf = (error, fallback) => error?.response?.data?.message || fallback;
const zone = { timeZone: "Asia/Kolkata" };
const dayKey = (date) => new Intl.DateTimeFormat("en-CA", { ...zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
const time = (date) => new Intl.DateTimeFormat("en-IN", { ...zone, hour: "numeric", minute: "2-digit" }).format(date).toUpperCase();

/** "Today, 11:24 AM", "Yesterday, 6:41 PM" or "27 Jan, 5:08 PM". */
function when(value) {
  if (!value) return "";
  const date = new Date(value), today = dayKey(new Date()), yesterday = dayKey(new Date(Date.now() - 86400000)), key = dayKey(date);
  const day = key === today ? "Today" : key === yesterday ? "Yesterday" : new Intl.DateTimeFormat("en-IN", { ...zone, day: "numeric", month: "short" }).format(date);
  return `${day}, ${time(date)}`;
}
/** "Thu, 30 Jan" for the next step in a list; with the time in the side panel. */
const nextDay = (value) => new Intl.DateTimeFormat("en-IN", { ...zone, weekday: "short", day: "numeric", month: "short" }).format(new Date(value));
const nextFull = (value) => `${nextDay(value)}, ${time(new Date(value))}`;
const initials = (name) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
// datetime-local works in the browser's time zone; the office is in India.
const toLocalInput = (value) => {
  if (!value) return "";
  const date = new Date(value), pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

function StageMark({ stage }) {
  return <span className="hr-stage" data-stage={stage}><i aria-hidden="true" />{STAGE_LABEL[stage] || stage}</span>;
}

/** A next step whose day has passed on someone still in the process: the thing HR needs to act on. */
const isLate = (candidate, now) => Boolean(candidate.nextAt) && !["hired", "closed"].includes(candidate.stage) && new Date(candidate.nextAt).getTime() < now;

function NextStep({ candidate, now }) {
  if (!candidate.nextStep && !candidate.nextAt) return <span className="hr-muted">—</span>;
  const late = isLate(candidate, now);
  return <span>{candidate.nextStep || "Next step"}{candidate.nextAt && <span className={late ? "hr-late" : "hr-muted-inline"}> ({late ? "late, was " : ""}{nextDay(candidate.nextAt)})</span>}</span>;
}

function timelineLine(entry) {
  if (entry.kind === "added") return `Added at ${STAGE_LABEL[entry.to] || "Screening"}`;
  if (entry.kind === "stage") return entry.to === "closed" ? "Not moving forward" : `Moved to ${STAGE_LABEL[entry.to] || entry.to}`;
  return "Details updated";
}

/** The chosen candidate: stage, next step, what changed, and the actions. */
function CandidateDetail({ candidate, canEdit, onClose, onEdit, onStage, busy }) {
  return <aside className="hr-pipe-detail" aria-labelledby="hr-candidate-title">
    <div className="hr-pipe-detail__head">
      <div className="min-w-0">
        <h2 id="hr-candidate-title">{candidate.name}</h2>
        <p>{candidate.role}</p>
      </div>
      <button type="button" className="hr-icon-button" aria-label="Close" onClick={onClose}><X size={16} aria-hidden="true" /></button>
    </div>
    <dl className="hr-pipe-facts">
      <div><dt>Stage</dt><dd>{canEdit
        ? <label className="hr-stage-select"><span className="sr-only">Move {candidate.name} to stage</span>
          <select value={candidate.stage} disabled={busy} onChange={(event) => onStage(event.target.value)} data-stage={candidate.stage}>
            {STAGES.map((stage) => <option key={stage.id} value={stage.id}>{stage.label}</option>)}
          </select></label>
        : <StageMark stage={candidate.stage} />}</dd></div>
      <div><dt>Next step</dt><dd>{candidate.nextStep || (candidate.nextAt ? "Scheduled" : "None set")}</dd></div>
      {candidate.nextAt && <div><dt>When</dt><dd>{nextFull(candidate.nextAt)}</dd></div>}
      {candidate.email && <div><dt>Email</dt><dd><a href={`mailto:${candidate.email}`}>{candidate.email}</a></dd></div>}
      {candidate.phone && <div><dt>Phone</dt><dd><a href={`tel:${candidate.phone.replace(/[^\d+]/g, "")}`}>{candidate.phone}</a></dd></div>}
    </dl>
    {candidate.notes && <div className="hr-pipe-notes"><h3>Notes</h3><p>{candidate.notes}</p></div>}
    <div className="hr-pipe-timeline">
      <h3>Activity timeline</h3>
      <ol>{candidate.history.map((entry, index) => <li key={`${entry.at}-${index}`}>
        <strong>{timelineLine(entry)}</strong>
        <span>{when(entry.at)}{entry.by?.name ? ` by ${entry.by.name}` : ""}</span>
      </li>)}</ol>
    </div>
    <button type="button" className="hr-primary hr-pipe-detail__action" onClick={onEdit}>{canEdit ? <><Pencil size={15} aria-hidden="true" />Edit candidate</> : "View all details"}</button>
  </aside>;
}

const BLANK = { name: "", role: "", email: "", phone: "", stage: "screening", nextStep: "", nextAt: "", notes: "" };

/** Add or edit a candidate. Read-only for people with view access. */
function CandidateForm({ open, candidate, roles, canEdit, canManage, onClose, onSaved, onRemoved }) {
  // The parent gives each opening a new key, so the draft starts from the candidate every time.
  const [draft, setDraft] = useState(() => candidate ? { ...BLANK, ...candidate, nextAt: toLocalInput(candidate.nextAt) } : BLANK);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const [confirming, setConfirming] = useState(false);
  const set = (key) => (event) => setDraft((old) => ({ ...old, [key]: event.target.value }));
  const readOnly = !canEdit;

  const save = async (event) => {
    event?.preventDefault();
    if (readOnly || saving) return;
    if (!draft.name.trim() || !draft.role.trim()) { setProblem("Add the candidate's name and the role."); return; }
    setSaving(true); setProblem("");
    const body = { name: draft.name, role: draft.role, email: draft.email, phone: draft.phone, stage: draft.stage, nextStep: draft.nextStep, notes: draft.notes,
      nextAt: draft.nextAt ? new Date(draft.nextAt).toISOString() : null };
    try {
      const saved = candidate ? await hrService.updateCandidate(candidate.id, candidate.version, body) : await hrService.addCandidate(body);
      toast.success(candidate ? "Candidate saved." : "Candidate added.");
      onSaved(saved);
    } catch (failure) {
      setProblem(messageOf(failure, "Couldn't save. Check your connection and try again."));
    } finally { setSaving(false); }
  };
  const remove = async () => {
    setSaving(true);
    try {
      await hrService.removeCandidate(candidate.id);
      toast.success("Candidate removed.");
      setConfirming(false);
      onRemoved(candidate.id);
    } catch (failure) {
      setProblem(messageOf(failure, "Couldn't remove the candidate. Try again."));
      setConfirming(false);
    } finally { setSaving(false); }
  };

  const id = (key) => `hr-candidate-${key}`;
  return <>
    <SidePanel open={open} busy={saving} onClose={onClose} title={candidate ? (readOnly ? candidate.name : "Edit candidate") : "Add candidate"}
      description={candidate ? candidate.role : "Track where they are in hiring and what happens next."}
      footer={readOnly ? <button type="button" className="hr-secondary" onClick={onClose}>Close</button> : <>
        {candidate && canManage && <button type="button" className="hr-danger-link mr-auto" onClick={() => setConfirming(true)} disabled={saving}><Trash2 size={15} aria-hidden="true" />Remove</button>}
        <button type="button" className="hr-secondary" onClick={onClose} disabled={saving}>Cancel</button>
        <button type="submit" form="hr-candidate-form" className="hr-primary" disabled={saving}>{saving ? "Saving…" : candidate ? "Save changes" : "Add candidate"}</button>
      </>}>
      <form id="hr-candidate-form" className="hr-candidate-form" onSubmit={save} onKeyDown={(event) => { if ((event.metaKey || event.ctrlKey) && event.key === "Enter") save(event); }}>
        {problem && <p className="hr-form-problem" role="alert">{problem}</p>}
        <fieldset disabled={readOnly || saving}>
          <div className="hr-grid-2">
            <label className="hr-label" htmlFor={id("name")}><span>Name <span className="hr-required" aria-hidden="true">*</span></span>
              <input id={id("name")} className="hr-control" value={draft.name} onChange={set("name")} maxLength={100} required autoComplete="off" /></label>
            <label className="hr-label" htmlFor={id("role")}><span>Role <span className="hr-required" aria-hidden="true">*</span></span>
              <input id={id("role")} className="hr-control" value={draft.role} onChange={set("role")} maxLength={100} required list="hr-candidate-roles" autoComplete="off" /></label>
            <datalist id="hr-candidate-roles">{roles.map((role) => <option key={role} value={role} />)}</datalist>
            <label className="hr-label" htmlFor={id("email")}>Email
              <input id={id("email")} className="hr-control" type="email" value={draft.email} onChange={set("email")} maxLength={200} autoComplete="off" /></label>
            <label className="hr-label" htmlFor={id("phone")}>Phone
              <input id={id("phone")} className="hr-control" type="tel" inputMode="tel" value={draft.phone} onChange={set("phone")} maxLength={30} autoComplete="off" /></label>
            <label className="hr-label" htmlFor={id("stage")}>Stage
              <select id={id("stage")} className="hr-control" value={draft.stage} onChange={set("stage")}>{STAGES.map((stage) => <option key={stage.id} value={stage.id}>{stage.label}</option>)}</select></label>
            <label className="hr-label" htmlFor={id("nextAt")}>Next step on
              <input id={id("nextAt")} className="hr-control" type="datetime-local" value={draft.nextAt} onChange={set("nextAt")} /></label>
          </div>
          <label className="hr-label" htmlFor={id("nextStep")}>Next step
            <input id={id("nextStep")} className="hr-control" value={draft.nextStep} onChange={set("nextStep")} maxLength={200} placeholder="For example: Panel interview" /></label>
          <label className="hr-label" htmlFor={id("notes")}>Notes
            <textarea id={id("notes")} className="hr-control" rows={4} value={draft.notes} onChange={set("notes")} maxLength={2000} /></label>
        </fieldset>
      </form>
    </SidePanel>
    <ConfirmDialog open={confirming} title="Remove this candidate?" description="Their details and timeline are deleted. This can't be undone."
      confirmLabel="Remove" destructive loading={saving} onConfirm={remove} onCancel={() => setConfirming(false)} />
  </>;
}

export default function HiringPipeline() {
  const { user } = useAuth();
  const level = moduleLevel(user, "hr");
  const canEdit = level === "edit" || level === "manage", canManage = level === "manage";
  const load = useCallback(() => hrService.getCandidates(), []);
  const { data, loading, error, reload, setData } = useAsyncResource(load, { errorMessage: "Couldn't load the candidates." });
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("all");
  const [stage, setStage] = useState("all");
  const [view, setView] = useState("list");
  const [lateOnly, setLateOnly] = useState(false);
  // The time the list was read, so "late" doesn't change under the reader between renders.
  const [now] = useState(() => Date.now());
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ open: false, candidate: null, key: 0 });
  const openForm = (candidate) => setForm((old) => ({ open: true, candidate, key: old.key + 1 }));
  const [moving, setMoving] = useState(false);
  const search = useDeferredValue(query.trim().toLowerCase());

  const candidates = useMemo(() => data?.candidates || [], [data]);
  const counts = data?.counts || { all: 0 };
  const roles = useMemo(() => [...new Set(candidates.map((candidate) => candidate.role))].sort((a, b) => a.localeCompare(b)), [candidates]);
  const late = useMemo(() => candidates.filter((candidate) => isLate(candidate, now)).length, [candidates, now]);
  const shown = useMemo(() => candidates.filter((candidate) => (!lateOnly || isLate(candidate, now)) && (role === "all" || candidate.role === role) && (stage === "all" || candidate.stage === stage)
    && (!search || [candidate.name, candidate.role, candidate.email, candidate.phone, candidate.nextStep].some((value) => String(value || "").toLowerCase().includes(search)))), [candidates, role, stage, search, lateOnly, now]);
  const current = candidates.find((candidate) => candidate.id === selected) || null;

  // Puts a saved candidate back into the list, most recently updated first.
  const replace = (saved) => setData((old) => {
    const list = [saved, ...(old?.candidates || []).filter((candidate) => candidate.id !== saved.id)];
    const next = { all: list.length };
    for (const item of STAGES) next[item.id] = list.filter((candidate) => candidate.stage === item.id).length;
    return { ...old, candidates: list, counts: next };
  });
  const moveTo = async (next) => {
    if (!current || next === current.stage) return;
    setMoving(true);
    try {
      replace(await hrService.updateCandidate(current.id, current.version, { stage: next }));
      toast.success(next === "closed" ? "Marked as not moving forward." : `Moved to ${STAGE_LABEL[next]}.`);
    } catch (failure) {
      toast.error(messageOf(failure, "Couldn't move the candidate. Try again."));
      if (failure?.response?.status === 409) reload(true);
    } finally { setMoving(false); }
  };

  if (error && !data) return <div className="hr-page"><CompactBand start title="Hiring process" line="Manage candidates and hiring stages." /><ModuleState compact what="the candidates" detail={error} onRetry={() => reload()} /></div>;

  // "Not moving forward" joins the stage strip once someone is in it (or it is the chosen filter).
  const stripIds = counts.closed || stage === "closed" ? [...STRIP, "closed"] : STRIP;
  const strip = [{ id: "all", label: "All candidates", value: counts.all }, ...stripIds.map((id) => ({ id, label: STAGE_LABEL[id], value: counts[id] || 0 }))];
  const none = Boolean(data) && !candidates.length;

  return <div className="hr-page">
    <CompactBand start title="Hiring process" line="Manage candidates and hiring stages."
      actions={<>
        <RefreshButton auto={false} onClick={() => reload(true)} busy={loading && Boolean(data)} />
        {canEdit && <button type="button" className="hr-primary" onClick={() => openForm(null)}><Plus size={16} aria-hidden="true" />Add candidate</button>}
      </>} />

    {!none && <nav className="hr-pipe-strip" aria-label="Candidates by stage">
      {strip.map((item) => <button key={item.id} type="button" aria-pressed={stage === item.id} onClick={() => setStage(item.id)}>
        <span>{item.label}</span><strong className={item.value ? undefined : "is-zero"}>{loading && !data ? "–" : item.value}</strong>
      </button>)}
    </nav>}

    {(late > 0 || lateOnly) && <p className="hr-pipe-late">
      <button type="button" aria-pressed={lateOnly} onClick={() => setLateOnly((value) => !value)}>
        {lateOnly ? "Show every candidate" : `${late} ${late === 1 ? "next step is" : "next steps are"} past their day`}
      </button>
    </p>}

    <div className={`hr-pipe-layout${current ? " has-detail" : ""}`}>
      <section className="hr-pipe-main" aria-label="Candidates">
        {!none && <div className="hr-pipe-filters">
          <div className="hr-searchbox">
            <Search size={16} aria-hidden="true" />
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search candidates" aria-label="Search candidates" />
          </div>
          {(roles.length > 1 || role !== "all") && <label className="hr-inline-select"><span>Role:</span>
            <select value={role} onChange={(event) => setRole(event.target.value)}><option value="all">All roles</option>{roles.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>}
          <div className="hr-view-switch" role="group" aria-label="View">
            <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}><List size={16} aria-hidden="true" />List</button>
            <button type="button" aria-pressed={view === "board"} onClick={() => setView("board")}><Columns2 size={16} aria-hidden="true" />Board</button>
          </div>
        </div>}

        {loading && !data && <div className="p-4"><SkeletonRows rows={5} label="Loading candidates" /></div>}
        {none && <div className="p-6"><EmptyState title="No candidates yet"
          description={canEdit ? "Use Add candidate for the people you are talking to, then move them through screening, interview, offer and hired." : "Candidates HR adds show up here."} /></div>}
        {data && candidates.length > 0 && !shown.length && <div className="p-6"><EmptyState title="Nothing matches" description="No candidate fits these filters."
          action={<button type="button" className="hr-secondary" onClick={() => { setQuery(""); setRole("all"); setStage("all"); setLateOnly(false); }}>Show everyone</button>} /></div>}

        {shown.length > 0 && view === "list" && <div className="hr-table-wrap">
          <table className="hr-table hr-pipe-table">
            <thead><tr><th scope="col">Candidate</th><th scope="col">Role</th><th scope="col">Stage</th><th scope="col">Next step</th><th scope="col">Updated</th><th scope="col"><span className="sr-only">Open</span></th></tr></thead>
            <tbody>{shown.map((candidate) => <tr key={candidate.id} className={candidate.id === selected ? "is-selected" : undefined} onClick={() => setSelected(candidate.id)}>
              <td><button type="button" className="hr-person" onClick={(event) => { event.stopPropagation(); setSelected(candidate.id); }} aria-pressed={candidate.id === selected}>
                <span className="hr-avatar" aria-hidden="true">{initials(candidate.name)}</span><span className="hr-person__name">{candidate.name}</span></button></td>
              <td>{candidate.role}</td>
              <td><StageMark stage={candidate.stage} /></td>
              <td className="hr-pipe-next"><NextStep candidate={candidate} now={now} /></td>
              <td className="hr-nowrap">{when(candidate.updatedAt)}</td>
              <td className="hr-chevron"><ChevronRight size={17} aria-hidden="true" /></td>
            </tr>)}</tbody>
          </table>
        </div>}

        {shown.length > 0 && view === "board" && <div className="hr-board">
          {STAGES.filter((item) => stage === "all" ? item.id !== "closed" || shown.some((candidate) => candidate.stage === "closed") : item.id === stage).map((column) => {
            const people = shown.filter((candidate) => candidate.stage === column.id);
            return <section key={column.id} className="hr-board__column" aria-label={`${column.label}, ${people.length}`}>
              <h3><StageMark stage={column.id} /><span>{people.length}</span></h3>
              {people.length ? <ul>{people.map((candidate) => <li key={candidate.id}>
                <button type="button" className={`hr-board__card${candidate.id === selected ? " is-selected" : ""}`} onClick={() => setSelected(candidate.id)} aria-pressed={candidate.id === selected}>
                  <strong>{candidate.name}</strong><span>{candidate.role}</span>
                  {(candidate.nextStep || candidate.nextAt) && <small><NextStep candidate={candidate} now={now} /></small>}
                </button></li>)}</ul> : <p className="hr-board__empty">No one here</p>}
            </section>;
          })}
        </div>}
        {shown.length > 0 && shown.length < candidates.length && <p className="hr-count">Showing {shown.length} of {candidates.length}</p>}
      </section>

      {current && <CandidateDetail candidate={current} canEdit={canEdit} busy={moving} onClose={() => setSelected(null)}
        onEdit={() => openForm(current)} onStage={moveTo} />}
    </div>

    <CandidateForm key={form.key} open={form.open} candidate={form.candidate} roles={roles} canEdit={canEdit} canManage={canManage}
      onClose={() => setForm((old) => ({ ...old, open: false }))}
      onSaved={(saved) => { replace(saved); setSelected(saved.id); setForm((old) => ({ ...old, open: false })); }}
      onRemoved={(id) => { setData((old) => { const list = old.candidates.filter((candidate) => candidate.id !== id); const next = { all: list.length }; for (const item of STAGES) next[item.id] = list.filter((candidate) => candidate.stage === item.id).length; return { ...old, candidates: list, counts: next }; }); setSelected(null); setForm((old) => ({ ...old, open: false })); }} />
  </div>;
}
