import { useCallback, useState } from "react";
import { ArrowDown, ArrowUp, ChevronRight, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, SkeletonRows } from "../../components/dash";
import { useAuth } from "../../context/authSessionContext";
import useAsyncResource from "../../hooks/useAsyncResource";
import { hasModule } from "../../utils/hubAccess";
import hrService from "./hrService";
import { ConflictBanner, Field, IconButton, SaveBar, ShareCard } from "./editorKit";
import { focusSoon, glide, formatWhen, move, newKey } from "./editorUtils";
import { useLeaveWarning } from "./editorHooks";

// HR edits the hiring process page here; candidates read it at /hiring-process
// on the website. Limits match server/modules/hr/hiringProcess.js.
const LIMITS = { title: 120, intro: 1000, steps: 12, stepTitle: 140, stepIntro: 600, points: 10, pointLabel: 100, pointText: 800, noteLabel: 60, noteText: 600, closing: 1000 };

// The editor's copy gives every step and point a local key, so fields keep focus while they move.
const toDraft = (page) => ({
  title: page.title,
  intro: page.intro,
  closing: page.closing,
  steps: page.steps.map((step) => ({
    key: newKey(),
    title: step.title,
    intro: step.intro,
    points: step.points.map((point) => ({ key: newKey(), label: point.label, text: point.text })),
    noteLabel: step.note?.label || "",
    noteText: step.note?.text || "",
    // Optional parts stay folded away until they have text or someone adds them.
    introOpen: Boolean(step.intro),
    noteOpen: Boolean(step.note?.text),
  })),
});

const toPage = (draft) => ({
  title: draft.title,
  intro: draft.intro,
  steps: draft.steps.map((step) => ({
    title: step.title,
    intro: step.intro,
    points: step.points.map(({ label, text }) => ({ label, text })),
    note: step.noteText.trim() ? { label: step.noteLabel, text: step.noteText } : null,
  })),
  closing: draft.closing,
});

const blankPoint = () => ({ key: newKey(), label: "", text: "" });
const blankStep = () => ({ key: newKey(), title: "", intro: "", points: [blankPoint()], noteLabel: "", noteText: "", introOpen: false, noteOpen: false });
// A step with an empty required field always stays open, so saving never stops on a hidden field.
const needsText = (step) => !step.title.trim() || step.points.some((point) => !point.text.trim()) || (step.noteOpen && !step.noteText.trim());
const stepSummary = (step) => [`${step.points.length} ${step.points.length === 1 ? "point" : "points"}`, step.intro.trim() && "intro", step.noteText.trim() && "note"].filter(Boolean).join(" · ");

export default function HiringProcessEditor() {
  const { user } = useAuth();
  const canEdit = hasModule(user, "hr", "edit");
  const load = useCallback(() => hrService.getHiringProcess(), []);
  const { data, loading, error, reload, setData } = useAsyncResource(load, { errorMessage: "Couldn't load the hiring process page." });
  const [base, setBase] = useState(null);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState(false);
  // Steps start folded to one line each; HR opens the one they are changing.
  const [openSteps, setOpenSteps] = useState(() => new Set());
  const openStep = (key, on = true) => setOpenSteps((current) => { const next = new Set(current); if (on) next.add(key); else next.delete(key); return next; });

  // A fresh copy from the server (first load, a save or a reload) becomes the editor's copy,
  // unless it already says exactly what is on screen.
  if (data && data !== base) {
    setBase(data);
    if (!draft || JSON.stringify(toPage(draft)) !== JSON.stringify(data.page)) setDraft(toDraft(data.page));
  }

  const dirty = Boolean(draft && base) && JSON.stringify(toPage(draft)) !== JSON.stringify(base.page);
  useLeaveWarning(dirty && canEdit, "You have unsaved changes on the hiring process page. Leave without saving?");

  const link = `${window.location.origin}${data?.publicPath || "/hiring-process"}`;
  const update = (field, value) => setDraft((current) => ({ ...current, [field]: value }));
  const updateSteps = (change) => setDraft((current) => ({ ...current, steps: change(current.steps) }));
  const updateStep = (index, change) => updateSteps((steps) => steps.map((step, i) => (i === index ? { ...step, ...change(step) } : step)));

  const addStep = () => {
    const step = blankStep();
    updateSteps((steps) => [...steps, step]);
    openStep(step.key);
    focusSoon(`${step.key}-title`);
  };
  const removeStep = (index) => {
    const removed = draft.steps[index];
    glide();
    updateSteps((steps) => steps.filter((_, i) => i !== index));
    toast(`Step ${index + 1} removed`, {
      description: removed.title || undefined,
      action: { label: "Undo", onClick: () => { glide(); updateSteps((steps) => [...steps.slice(0, index), removed, ...steps.slice(index)]); } },
    });
  };
  const moveStep = (index, to) => {
    const { key } = draft.steps[index];
    glide();
    updateSteps((steps) => move(steps, index, to));
    const atEdge = to === 0 || to === draft.steps.length - 1;
    focusSoon(`${key}-${(to < index) !== atEdge ? "up" : "down"}`);
  };
  const addPoint = (stepIndex) => {
    const point = blankPoint();
    updateStep(stepIndex, (step) => ({ points: [...step.points, point] }));
    focusSoon(`${point.key}-label`);
  };
  const updatePoint = (stepIndex, pointIndex, field, value) =>
    updateStep(stepIndex, (step) => ({ points: step.points.map((point, i) => (i === pointIndex ? { ...point, [field]: value } : point)) }));
  const removePoint = (stepIndex, pointIndex) => { glide(); updateStep(stepIndex, (step) => ({ points: step.points.filter((_, i) => i !== pointIndex) })); };
  const movePoint = (stepIndex, pointIndex, to) => {
    const step = draft.steps[stepIndex];
    const { key } = step.points[pointIndex];
    glide();
    updateStep(stepIndex, (current) => ({ points: move(current.points, pointIndex, to) }));
    const atEdge = to === 0 || to === step.points.length - 1;
    focusSoon(`${key}-${(to < pointIndex) !== atEdge ? "up" : "down"}`);
  };

  const save = async (event) => {
    event.preventDefault();
    if (!dirty || saving) return;
    setSaving(true);
    try {
      const saved = await hrService.saveHiringProcess(toPage(draft), base.revision);
      setData(saved);
      setConflict(false);
      toast.success("Saved. The page is live.");
      focusSoon("hr-save-status");
    } catch (failure) {
      if (failure.response?.status === 409) setConflict(true);
      else toast.error(failure.response?.data?.message || "Couldn't save. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };
  const discard = () => setDraft(toDraft(base.page));

  return <div className="max-w-(--page-read)">
    <PageHeader title="Careers page" description="The hiring process page HR shares with candidates. Saved changes show on the website straight away." />

    {error && <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
      {error} <button type="button" className="font-medium underline" onClick={() => reload()}>Try again</button>
    </div>}
    {loading && !draft && <SkeletonRows rows={6} label="Loading the hiring process page" />}

    {draft && <div className="hr-layout">
      <aside className="hr-aside">
        <ShareCard link={link} title="Share with candidates" label="Link to the hiring process page"
          description="Send this link by WhatsApp or email. Anyone with it can read the page; search engines are asked not to list it." />
        <div className="rounded-xl border border-zinc-200 bg-white p-5">
          <p id="hr-save-status" tabIndex={-1} className="text-xs leading-5 text-zinc-500 outline-none">
            {base.revision > 0
              ? <>Last saved {formatWhen(base.updatedAt)}{base.updatedBy ? ` by ${base.updatedBy}` : ""}.</>
              : "Not edited yet. The page shows the first version, taken from HR's hiring document."}
          </p>
        </div>
      </aside>

      <form onSubmit={save} className="hr-form" aria-label="Hiring process page">
        {conflict && <ConflictBanner what="this page" onReload={() => { setConflict(false); reload(); }} />}
        {!canEdit && <p className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-600">You can view this page. Ask an admin for edit access to HR to change it.</p>}

        <fieldset disabled={!canEdit || saving} className="hr-fieldset space-y-6">
          <section aria-labelledby="hr-heading-title" className="hr-card space-y-5">
            <h2 id="hr-heading-title" className="text-base font-semibold text-zinc-900">Page heading</h2>
            <Field id="hr-title" label="Title" required max={LIMITS.title} value={draft.title} onChange={(value) => update("title", value)} />
            <Field id="hr-intro" label="Introduction" multiline rows={3} max={LIMITS.intro} value={draft.intro} onChange={(value) => update("intro", value)}
              hint="Shown under the title, before the steps." />
          </section>

          <section aria-labelledby="hr-steps-title" className="space-y-4">
            <div className="flex items-baseline justify-between gap-3 px-1">
              <h2 id="hr-steps-title" className="text-base font-semibold text-zinc-900">Steps <span className="ml-1 text-xs font-normal text-zinc-500">{draft.steps.length} of {LIMITS.steps}</span></h2>
              {draft.steps.length > 1 && <button type="button" className="hr-text-button"
                onClick={() => setOpenSteps(openSteps.size >= draft.steps.length ? new Set() : new Set(draft.steps.map((step) => step.key)))}>
                {openSteps.size >= draft.steps.length ? "Fold all steps" : "Open all steps"}
              </button>}
            </div>

            {draft.steps.map((step, index) => {
              const number = index + 1;
              const isOpen = openSteps.has(step.key) || needsText(step);
              return <section key={step.key} id={step.key} data-glide={step.key} aria-labelledby={`${step.key}-heading`} className={`hr-card hr-step${isOpen ? " is-open" : ""}`}>
                <div className="hr-step__head">
                  <h3 id={`${step.key}-heading`} className="min-w-0 flex-1">
                    <button type="button" className="hr-step__toggle" aria-expanded={isOpen} aria-controls={`${step.key}-body`} onClick={() => openStep(step.key, !isOpen)}>
                      <ChevronRight size={16} aria-hidden="true" className="hr-step__chev" />
                      <span className="hr-step__label">Step {number}</span>
                      <span className="hr-step__title">{step.title || "Untitled step"}</span>
                      {!isOpen && <span className="hr-step__meta">{stepSummary(step)}</span>}
                    </button>
                  </h3>
                  {canEdit && <div className="flex gap-1">
                    <IconButton id={`${step.key}-up`} tone="tertiary" label={`Move step ${number} up`} disabled={index === 0} onClick={() => moveStep(index, index - 1)}><ArrowUp size={15} aria-hidden="true" /></IconButton>
                    <IconButton id={`${step.key}-down`} tone="tertiary" label={`Move step ${number} down`} disabled={index === draft.steps.length - 1} onClick={() => moveStep(index, index + 1)}><ArrowDown size={15} aria-hidden="true" /></IconButton>
                    <IconButton label={`Remove step ${number}`} tone="tertiary" disabled={draft.steps.length === 1} onClick={() => removeStep(index)}><Trash2 size={15} aria-hidden="true" /></IconButton>
                  </div>}
                </div>
                {isOpen && <div id={`${step.key}-body`} className="hr-step__body space-y-5">
                <Field id={`${step.key}-title`} label="Step title" required max={LIMITS.stepTitle} value={step.title} onChange={(value) => updateStep(index, () => ({ title: value }))} />
                {step.introOpen && <Field id={`${step.key}-intro`} label="Introduction" multiline max={LIMITS.stepIntro} value={step.intro}
                  onChange={(value) => updateStep(index, () => ({ intro: value }))}
                  onRemove={canEdit ? () => { updateStep(index, () => ({ intro: "", introOpen: false })); focusSoon(`${step.key}-add-intro`); } : undefined}
                  removeLabel={`Remove the introduction of step ${number}`} />}

                <div>
                  <p className="text-sm font-medium text-zinc-800">Points</p>
                  {index === 0 && <p className="mt-1 text-xs leading-5 text-zinc-500">Each point has a short heading and its text, like "Shortlisting".</p>}
                  <ol className="mt-3 space-y-3">
                    {step.points.map((point, pointIndex) => {
                      const where = `point ${pointIndex + 1} of step ${number}`;
                      return <li key={point.key} data-glide={point.key} className="hr-point">
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-xs font-medium text-zinc-500">Point {pointIndex + 1}</p>
                          {canEdit && <div className="flex gap-1">
                            <IconButton id={`${point.key}-up`} tone="tertiary" label={`Move ${where} up`} disabled={pointIndex === 0} onClick={() => movePoint(index, pointIndex, pointIndex - 1)}><ArrowUp size={14} aria-hidden="true" /></IconButton>
                            <IconButton id={`${point.key}-down`} tone="tertiary" label={`Move ${where} down`} disabled={pointIndex === step.points.length - 1} onClick={() => movePoint(index, pointIndex, pointIndex + 1)}><ArrowDown size={14} aria-hidden="true" /></IconButton>
                            <IconButton label={`Remove ${where}`} tone="tertiary" onClick={() => removePoint(index, pointIndex)}><Trash2 size={14} aria-hidden="true" /></IconButton>
                          </div>}
                        </div>
                        <div className="hr-pair mt-2">
                          <Field id={`${point.key}-label`} label="Heading" max={LIMITS.pointLabel} value={point.label} onChange={(value) => updatePoint(index, pointIndex, "label", value)} />
                          <Field id={`${point.key}-text`} label="Text" required multiline max={LIMITS.pointText} value={point.text} onChange={(value) => updatePoint(index, pointIndex, "text", value)} />
                        </div>
                      </li>;
                    })}
                  </ol>
                  {canEdit && <button type="button" className="dashboard-action dashboard-action--secondary dashboard-action--compact mt-3" disabled={step.points.length >= LIMITS.points} onClick={() => addPoint(index)}>
                    <Plus size={14} aria-hidden="true" />Add point
                  </button>}
                </div>

                {step.noteOpen && <div className="hr-note-fields">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-sm font-medium text-zinc-800">Highlighted note</p>
                    {canEdit && <button type="button" className="hr-remove-link" aria-label={`Remove the note of step ${number}`}
                      onClick={() => { updateStep(index, () => ({ noteLabel: "", noteText: "", noteOpen: false })); focusSoon(`${step.key}-add-note`); }}>Remove</button>}
                  </div>
                  <p className="mt-1 text-xs leading-5 text-zinc-500">Shown in a box at the end of the step, for rules candidates must not miss.</p>
                  <div className="hr-pair mt-3">
                    <Field id={`${step.key}-note-label`} label="Heading" max={LIMITS.noteLabel} value={step.noteLabel} placeholder="For example: Please note" onChange={(value) => updateStep(index, () => ({ noteLabel: value }))} />
                    <Field id={`${step.key}-note-text`} label="Text" required multiline max={LIMITS.noteText} value={step.noteText} onChange={(value) => updateStep(index, () => ({ noteText: value }))} />
                  </div>
                </div>}

                {canEdit && (!step.introOpen || !step.noteOpen) && <div className="flex flex-wrap gap-2 border-t border-zinc-100 pt-4">
                  {!step.introOpen && <button id={`${step.key}-add-intro`} type="button" className="dashboard-action dashboard-action--tertiary dashboard-action--compact"
                    onClick={() => { updateStep(index, () => ({ introOpen: true })); focusSoon(`${step.key}-intro`); }}>
                    <Plus size={14} aria-hidden="true" />Introduction<span className="sr-only"> for step {number}</span>
                  </button>}
                  {!step.noteOpen && <button id={`${step.key}-add-note`} type="button" className="dashboard-action dashboard-action--tertiary dashboard-action--compact"
                    onClick={() => { updateStep(index, () => ({ noteOpen: true })); focusSoon(`${step.key}-note-label`); }}>
                    <Plus size={14} aria-hidden="true" />Highlighted note<span className="sr-only"> for step {number}</span>
                  </button>}
                </div>}
                </div>}
              </section>;
            })}

            {canEdit && <button type="button" className="hr-add-step" disabled={draft.steps.length >= LIMITS.steps} onClick={addStep}>
              <Plus size={16} aria-hidden="true" />{draft.steps.length >= LIMITS.steps ? `Up to ${LIMITS.steps} steps` : "Add step"}
            </button>}
          </section>

          <section aria-labelledby="hr-closing-title" className="hr-card space-y-5">
            <h2 id="hr-closing-title" className="text-base font-semibold text-zinc-900">Closing note</h2>
            <Field id="hr-closing" label="Text" multiline rows={3} max={LIMITS.closing} value={draft.closing} onChange={(value) => update("closing", value)}
              hint="Shown at the end of the page, for example how to reach HR with questions." />
          </section>
        </fieldset>

        {canEdit && <SaveBar dirty={dirty} saving={saving} onDiscard={discard} />}
      </form>
    </div>}
  </div>;
}
