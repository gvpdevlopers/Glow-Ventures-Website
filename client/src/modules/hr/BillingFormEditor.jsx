import { useCallback, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { BackLink, PageHeader, SkeletonRows } from "../../components/dash";
import { useAuth } from "../../context/authSessionContext";
import useAsyncResource from "../../hooks/useAsyncResource";
import { hasModule } from "../../utils/hubAccess";
import hrService from "./hrService";
import { ConflictBanner, Field, IconButton, SaveBar, ShareCard } from "./editorKit";
import { focusSoon, glide, formatWhen, inputClass, move, newKey } from "./editorUtils";
import { useLeaveWarning } from "./editorHooks";

// HR edits the Billing & Service Agreement form here; clients fill it in at
// /billing-agreement on the website. The server sends its limits with the form
// (server/modules/hr/billingForm.js); these are the same, for before it loads.
const DEFAULT_LIMITS = { title: 120, intro: 600, fields: 30, fieldLabel: 140, fieldHelp: 300, options: 30, option: 80, terms: 40, termTitle: 120, termBody: 3000, declaration: 3000, consent: 400, thankYou: 600 };

// What the website checks for each kind of answer, shown under the type.
const TYPE_NOTES = {
  text: "One line of text.",
  textarea: "Several lines of text.",
  email: "Must be a valid email address. The form also spots common typos, like gmial.com.",
  phone: "Must be a phone number with 8 to 15 digits.",
  gstin_pan: "Must be a valid GSTIN or PAN. The form shows the state and the holder type as the client types.",
  address: "Several lines. The form reminds the client to add the PIN code.",
  number: "Must be a number.",
  date: "The client picks a date.",
  select: "The client picks one of the choices below.",
};

const newFieldId = (taken) => {
  let id;
  do { id = `f_${Math.random().toString(36).slice(2, 8)}`; } while (taken.has(id));
  return id;
};
const blankOption = () => ({ key: newKey("o"), text: "" });

// The editor's copy gives every question, choice and term a local key, so fields keep focus while they move.
const toDraft = (form) => ({
  title: form.title,
  intro: form.intro,
  fields: form.fields.map((field) => ({
    key: newKey("q"), id: field.id, label: field.label, help: field.help, type: field.type, required: field.required,
    options: field.options.map((text) => ({ key: newKey("o"), text })),
    helpOpen: Boolean(field.help),
  })),
  terms: form.terms.map((term) => ({ key: newKey("t"), title: term.title, body: term.body })),
  declaration: form.declaration,
  consent: form.consent,
  thankYou: form.thankYou,
});

const toForm = (draft) => ({
  title: draft.title,
  intro: draft.intro,
  fields: draft.fields.map((field) => ({
    id: field.id, label: field.label, help: field.help, type: field.type, required: field.required,
    options: field.type === "select" ? field.options.map((option) => option.text) : [],
  })),
  terms: draft.terms.map(({ title, body }) => ({ title, body })),
  declaration: draft.declaration,
  consent: draft.consent,
  thankYou: draft.thankYou,
});

const SECTIONS = [["hr-form-heading", "Heading"], ["hr-form-questions", "Questions"], ["hr-form-terms", "Terms"], ["hr-form-declaration", "Declaration"], ["hr-form-after", "After sending"]];

export default function BillingFormEditor() {
  const { user } = useAuth();
  const canEdit = hasModule(user, "hr", "edit");
  const load = useCallback(() => hrService.getBillingForm(), []);
  const { data, loading, error, reload, setData } = useAsyncResource(load, { errorMessage: "Couldn't load the billing form." });
  const [base, setBase] = useState(null);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState(false);

  // A fresh copy from the server (first load, a save or a reload) becomes the editor's copy,
  // unless it already says exactly what is on screen.
  if (data && data !== base) {
    setBase(data);
    if (!draft || JSON.stringify(toForm(draft)) !== JSON.stringify(data.form)) setDraft(toDraft(data.form));
  }

  const dirty = Boolean(draft && base) && JSON.stringify(toForm(draft)) !== JSON.stringify(base.form);
  useLeaveWarning(dirty && canEdit, "You have unsaved changes to the billing form. Leave without saving?");

  const limits = data?.limits || DEFAULT_LIMITS;
  const fieldTypes = data?.fieldTypes || {};
  const link = `${window.location.origin}${data?.publicPath || "/billing-agreement"}`;

  const update = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const updateList = (list, change) => setDraft((current) => ({ ...current, [list]: change(current[list]) }));
  const updateItem = (list, index, change) => updateList(list, (items) => items.map((item, i) => (i === index ? { ...item, ...change(item) } : item)));

  const moveItem = (list, index, to) => {
    const { key } = draft[list][index];
    glide();
    updateList(list, (items) => move(items, index, to));
    const atEdge = to === 0 || to === draft[list].length - 1;
    focusSoon(`${key}-${(to < index) !== atEdge ? "up" : "down"}`);
  };
  const removeItem = (list, index, message) => {
    const removed = draft[list][index];
    glide();
    updateList(list, (items) => items.filter((_, i) => i !== index));
    toast(message, {
      description: list === "fields" ? "Answers clients already sent for it stay in their responses." : removed.title || undefined,
      action: { label: "Undo", onClick: () => { glide(); updateList(list, (items) => [...items.slice(0, index), removed, ...items.slice(index)]); } },
    });
  };

  const addField = () => {
    const field = { key: newKey("q"), id: newFieldId(new Set(draft.fields.map((item) => item.id))), label: "", help: "", type: "text", required: true, options: [], helpOpen: false };
    updateList("fields", (fields) => [...fields, field]);
    focusSoon(`${field.key}-label`);
  };
  const setType = (index, type) => updateItem("fields", index, (field) => ({
    type,
    // A new dropdown starts with two empty choices to fill in.
    options: type === "select" && field.options.length < 2 ? [...field.options, ...Array.from({ length: 2 - field.options.length }, blankOption)] : field.options,
  }));
  const addOption = (index) => {
    const option = blankOption();
    updateItem("fields", index, (field) => ({ options: [...field.options, option] }));
    focusSoon(option.key);
  };
  const updateOption = (index, optionIndex, text) => updateItem("fields", index, (field) => ({ options: field.options.map((option, i) => (i === optionIndex ? { ...option, text } : option)) }));
  const removeOption = (index, optionIndex) => updateItem("fields", index, (field) => ({ options: field.options.filter((_, i) => i !== optionIndex) }));

  const addTerm = () => {
    const term = { key: newKey("t"), title: "", body: "" };
    updateList("terms", (terms) => [...terms, term]);
    focusSoon(`${term.key}-title`);
  };

  const save = async (event) => {
    event.preventDefault();
    if (!dirty || saving) return;
    setSaving(true);
    try {
      const saved = await hrService.saveBillingForm(toForm(draft), base.revision);
      setData(saved);
      setConflict(false);
      toast.success("Saved. The form is live for new clients.");
      focusSoon("hr-save-status");
    } catch (failure) {
      if (failure.response?.status === 409) setConflict(true);
      else toast.error(failure.response?.data?.message || "Couldn't save. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };
  const discard = () => setDraft(toDraft(base.form));

  const jump = (id) => {
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    target.focus({ preventScroll: true });
  };

  return <div className="max-w-(--page-read)">
    <BackLink to="/m/hr/billing-form">Billing form</BackLink>
    <PageHeader title="Edit billing form" description="The questions, terms and declaration clients see on the billing & service agreement form." />

    {error && <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
      {error} <button type="button" className="font-medium underline" onClick={() => reload()}>Try again</button>
    </div>}
    {loading && !draft && <SkeletonRows rows={6} label="Loading the billing form" />}

    {draft && <div className="hr-layout">
      <aside className="hr-aside">
        <ShareCard link={link} title="Share with clients" label="Link to the billing form"
          description="Send this link by WhatsApp or email. Anyone with it can fill in the form; search engines are asked not to list it." />
        <div className="rounded-xl border border-zinc-200 bg-white p-5">
          <p id="hr-save-status" tabIndex={-1} className="text-xs leading-5 text-zinc-500 outline-none">
            {base.revision > 0
              ? <>Last saved {formatWhen(base.updatedAt)}{base.updatedBy ? ` by ${base.updatedBy}` : ""}.</>
              : "Not edited yet. The form shows the first version, taken from HR’s billing document."}
          </p>
          <p className="mt-2 text-xs leading-5 text-zinc-500">Changes apply to new submissions. Clients who already sent the form keep the terms they accepted.</p>
          <nav aria-label="Form sections" className="hr-outline mt-4 border-t border-zinc-100 pt-4">
            <p className="text-xs font-medium text-zinc-500">Sections</p>
            <ol className="mt-2 space-y-0.5">
              {SECTIONS.map(([id, label], index) => <li key={id}>
                <button type="button" onClick={() => jump(id)} className="hr-outline__link">
                  <span className="hr-outline__number">{String(index + 1).padStart(2, "0")}</span>
                  <span className="truncate">{label}</span>
                  {id === "hr-form-questions" && <span className="ml-auto text-xs text-zinc-500">{draft.fields.length}</span>}
                  {id === "hr-form-terms" && <span className="ml-auto text-xs text-zinc-500">{draft.terms.length}</span>}
                </button>
              </li>)}
            </ol>
          </nav>
        </div>
      </aside>

      <form onSubmit={save} className="hr-form" aria-label="Billing form">
        {conflict && <ConflictBanner what="the billing form" onReload={() => { setConflict(false); reload(); }} />}
        {!canEdit && <p className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-600">You can view this form. Ask an admin for edit access to HR to change it.</p>}

        <fieldset disabled={!canEdit || saving} className="hr-fieldset space-y-6">
          <section id="hr-form-heading" tabIndex={-1} aria-labelledby="hr-form-heading-title" className="hr-card hr-anchor space-y-5">
            <h2 id="hr-form-heading-title" className="text-base font-semibold text-zinc-900">Heading</h2>
            <Field id="hr-form-title" label="Title" required max={limits.title} value={draft.title} onChange={(value) => update("title", value)} />
            <Field id="hr-form-intro" label="Introduction" multiline rows={2} max={limits.intro} value={draft.intro} onChange={(value) => update("intro", value)}
              hint="Shown under the title." />
          </section>

          <section id="hr-form-questions" tabIndex={-1} aria-labelledby="hr-form-questions-title" className="hr-anchor space-y-4">
            <div className="flex items-baseline justify-between gap-3 px-1">
              <h2 id="hr-form-questions-title" className="text-base font-semibold text-zinc-900">Questions</h2>
              <p className="text-xs text-zinc-500">{draft.fields.length} of {limits.fields}</p>
            </div>

            {draft.fields.map((field, index) => {
              const number = index + 1;
              return <section key={field.key} id={field.key} data-glide={field.key} aria-labelledby={`${field.key}-heading`} className="hr-card hr-step space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 id={`${field.key}-heading`} className="hr-step__label">Question {number}</h3>
                  {canEdit && <div className="flex gap-1.5">
                    <IconButton id={`${field.key}-up`} label={`Move question ${number} up`} disabled={index === 0} onClick={() => moveItem("fields", index, index - 1)}><ArrowUp size={15} aria-hidden="true" /></IconButton>
                    <IconButton id={`${field.key}-down`} label={`Move question ${number} down`} disabled={index === draft.fields.length - 1} onClick={() => moveItem("fields", index, index + 1)}><ArrowDown size={15} aria-hidden="true" /></IconButton>
                    <IconButton label={`Remove question ${number}`} tone="destructive" disabled={draft.fields.length === 1} onClick={() => removeItem("fields", index, `Question ${number} removed`)}><Trash2 size={15} aria-hidden="true" /></IconButton>
                  </div>}
                </div>

                <div className="hr-question">
                  <Field id={`${field.key}-label`} label="Question" required max={limits.fieldLabel} value={field.label}
                    onChange={(value) => updateItem("fields", index, () => ({ label: value }))} />
                  <div className="min-w-0">
                    <label htmlFor={`${field.key}-type`} className="text-sm font-medium text-zinc-800">Answer type</label>
                    <select id={`${field.key}-type`} value={field.type} onChange={(event) => setType(index, event.target.value)}
                      aria-describedby={`${field.key}-type-note`} className={`${inputClass} min-h-11`}>
                      {Object.entries(fieldTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      {!fieldTypes[field.type] && <option value={field.type}>{field.type}</option>}
                    </select>
                  </div>
                </div>
                <p id={`${field.key}-type-note`} className="-mt-2 text-xs leading-5 text-zinc-500">{TYPE_NOTES[field.type]}</p>

                <label className="hr-check">
                  <input type="checkbox" checked={field.required} onChange={(event) => updateItem("fields", index, () => ({ required: event.target.checked }))} />
                  <span>Required: clients can’t continue without it</span>
                </label>

                {field.type === "select" && <div className="hr-choices">
                  <p className="text-sm font-medium text-zinc-800">Choices</p>
                  <ol className="mt-2 space-y-2">
                    {field.options.map((option, optionIndex) => <li key={option.key} className="flex items-center gap-2">
                      <span className="hr-outline__number w-5 text-right" aria-hidden="true">{optionIndex + 1}</span>
                      <input id={option.key} value={option.text} maxLength={limits.option} required aria-label={`Choice ${optionIndex + 1} of question ${number}`}
                        onChange={(event) => updateOption(index, optionIndex, event.target.value)} className={`${inputClass.replace("mt-2 ", "")} min-h-10`} />
                      {canEdit && <IconButton label={`Remove choice ${optionIndex + 1} of question ${number}`} disabled={field.options.length <= 2}
                        onClick={() => removeOption(index, optionIndex)}><X size={14} aria-hidden="true" /></IconButton>}
                    </li>)}
                  </ol>
                  {canEdit && <button type="button" className="dashboard-action dashboard-action--secondary dashboard-action--compact mt-3" disabled={field.options.length >= limits.options} onClick={() => addOption(index)}>
                    <Plus size={14} aria-hidden="true" />Add choice
                  </button>}
                </div>}

                {field.helpOpen && <Field id={`${field.key}-help`} label="Hint" max={limits.fieldHelp} value={field.help}
                  onChange={(value) => updateItem("fields", index, () => ({ help: value }))}
                  hint="Shown below the answer box, for example: As per GST, if applicable."
                  onRemove={canEdit ? () => { updateItem("fields", index, () => ({ help: "", helpOpen: false })); focusSoon(`${field.key}-add-help`); } : undefined}
                  removeLabel={`Remove the hint of question ${number}`} />}
                {canEdit && !field.helpOpen && <div className="border-t border-zinc-100 pt-4">
                  <button id={`${field.key}-add-help`} type="button" className="dashboard-action dashboard-action--tertiary dashboard-action--compact"
                    onClick={() => { updateItem("fields", index, () => ({ helpOpen: true })); focusSoon(`${field.key}-help`); }}>
                    <Plus size={14} aria-hidden="true" />Hint<span className="sr-only"> for question {number}</span>
                  </button>
                </div>}
              </section>;
            })}

            {canEdit && <button type="button" className="hr-add-step" disabled={draft.fields.length >= limits.fields} onClick={addField}>
              <Plus size={16} aria-hidden="true" />{draft.fields.length >= limits.fields ? `Up to ${limits.fields} questions` : "Add question"}
            </button>}
          </section>

          <section id="hr-form-terms" tabIndex={-1} aria-labelledby="hr-form-terms-title" className="hr-anchor space-y-4">
            <div className="flex items-baseline justify-between gap-3 px-1">
              <h2 id="hr-form-terms-title" className="text-base font-semibold text-zinc-900">Terms & conditions</h2>
              <p className="text-xs text-zinc-500">{draft.terms.length} of {limits.terms}</p>
            </div>
            <p className="px-1 text-xs leading-5 text-zinc-500">
              Put <code className="hr-code">**double asterisks**</code> around words to show them in bold. Leave an empty line between paragraphs.
            </p>

            {draft.terms.map((term, index) => {
              const number = index + 1;
              return <section key={term.key} id={term.key} data-glide={term.key} aria-labelledby={`${term.key}-heading`} className="hr-card hr-step space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 id={`${term.key}-heading`} className="hr-step__label">Term {number}</h3>
                  {canEdit && <div className="flex gap-1.5">
                    <IconButton id={`${term.key}-up`} label={`Move term ${number} up`} disabled={index === 0} onClick={() => moveItem("terms", index, index - 1)}><ArrowUp size={15} aria-hidden="true" /></IconButton>
                    <IconButton id={`${term.key}-down`} label={`Move term ${number} down`} disabled={index === draft.terms.length - 1} onClick={() => moveItem("terms", index, index + 1)}><ArrowDown size={15} aria-hidden="true" /></IconButton>
                    <IconButton label={`Remove term ${number}`} tone="destructive" disabled={draft.terms.length === 1} onClick={() => removeItem("terms", index, `Term ${number} removed`)}><Trash2 size={15} aria-hidden="true" /></IconButton>
                  </div>}
                </div>
                <Field id={`${term.key}-title`} label="Title" required max={limits.termTitle} value={term.title} onChange={(value) => updateItem("terms", index, () => ({ title: value }))} />
                <Field id={`${term.key}-body`} label="Text" required multiline rows={4} max={limits.termBody} value={term.body} onChange={(value) => updateItem("terms", index, () => ({ body: value }))} />
              </section>;
            })}

            {canEdit && <button type="button" className="hr-add-step" disabled={draft.terms.length >= limits.terms} onClick={addTerm}>
              <Plus size={16} aria-hidden="true" />{draft.terms.length >= limits.terms ? `Up to ${limits.terms} terms` : "Add term"}
            </button>}
          </section>

          <section id="hr-form-declaration" tabIndex={-1} aria-labelledby="hr-form-declaration-title" className="hr-card hr-anchor space-y-5">
            <h2 id="hr-form-declaration-title" className="text-base font-semibold text-zinc-900">Declaration & acceptance</h2>
            <Field id="hr-form-declaration-text" label="Declaration" required multiline rows={5} max={limits.declaration} value={draft.declaration}
              onChange={(value) => update("declaration", value)} hint="Shown on the last step, before the client accepts." />
            <Field id="hr-form-consent" label="Agreement checkbox" required max={limits.consent} value={draft.consent}
              onChange={(value) => update("consent", value)} hint="The box clients tick to accept. They can’t send the form without it." />
          </section>

          <section id="hr-form-after" tabIndex={-1} aria-labelledby="hr-form-after-title" className="hr-card hr-anchor space-y-5">
            <h2 id="hr-form-after-title" className="text-base font-semibold text-zinc-900">After sending</h2>
            <Field id="hr-form-thanks" label="Thank-you message" multiline rows={2} max={limits.thankYou} value={draft.thankYou}
              onChange={(value) => update("thankYou", value)} hint="Shown with the client’s reference number once the form is sent." />
          </section>
        </fieldset>

        {canEdit && <SaveBar dirty={dirty} saving={saving} onDiscard={discard} />}
      </form>
    </div>}
  </div>;
}
