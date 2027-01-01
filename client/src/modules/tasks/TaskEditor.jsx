import { useId, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { SidePanel } from "../../components/dash";
import DateField from "../../components/dash/DateField";
import CustomSelect from "../../components/CustomSelect";
import tasksService from "./tasksService";
import { PRIORITY, REPEAT, STATUS, addDays, errorText, isConflict, officeToday, useTasks } from "./shared";

/** Quick due dates: today, tomorrow, and the coming Monday (office dates in India). */
function dueShortcuts() {
  const today = officeToday();
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
  return [{ label: "Today", date: today }, { label: "Tomorrow", date: addDays(today, 1) }, { label: "Next Monday", date: addDays(today, ((8 - weekday) % 7) || 7) }];
}

const blank = (me) => ({
  title: "", description: "", assigneeIds: [me.id], priority: "normal", status: "todo", dueDate: "", dueTime: "",
  labels: "", checklist: [], links: [], repeat: "none", estimateHours: "", blockedReason: "",
});

const fromTask = (task) => ({
  title: task.title, description: task.description || "", assigneeIds: task.assignees.map((person) => person.id),
  priority: task.priority, status: task.status, dueDate: task.dueDate || "", dueTime: task.dueTime || "",
  labels: (task.labels || []).join(", "), checklist: (task.checklist || []).map((item) => ({ ...item })),
  links: (task.links || []).map((link) => ({ ...link })), repeat: task.repeat?.every || "none",
  estimateHours: task.estimateHours ?? "", blockedReason: task.blockedReason || "",
});

/**
 * Create a task, or edit one (`task`). Leads choose anyone; team members make tasks for themselves.
 * Calls onSaved(task) after saving.
 */
export default function TaskEditor({ open, task = null, defaults = {}, onClose, onSaved }) {
  const { me, people, isLead } = useTasks();
  const [form, setForm] = useState(() => (task ? fromTask(task) : { ...blank(me), ...defaults }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const id = useId();
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const progressOnly = task && task.rights !== "all";

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    const payload = progressOnly
      ? { status: form.status, blockedReason: form.blockedReason, checklist: form.checklist }
      : {
        title: form.title, description: form.description, assigneeIds: form.assigneeIds, priority: form.priority,
        dueDate: form.dueDate || null, dueTime: form.dueDate && form.dueTime ? form.dueTime : null,
        labels: form.labels.split(",").map((label) => label.trim()).filter(Boolean),
        checklist: form.checklist.filter((item) => item.text.trim()), links: form.links.filter((link) => link.url.trim()),
        repeat: form.repeat, estimateHours: form.estimateHours === "" ? null : Number(form.estimateHours),
        ...(task ? { status: form.status, blockedReason: form.blockedReason } : {}),
      };
    setSaving(true);
    try {
      const saved = task ? await tasksService.updateTask(task._id, task.version, payload) : await tasksService.createTask(payload);
      toast.success(task ? "Task saved" : `Task ${saved.task.label} created`);
      onSaved?.(saved.task);
    } catch (failure) {
      setError(isConflict(failure) ? "Someone changed this task while you were editing. Close and open it again to see their changes." : errorText(failure, "Couldn't save the task. Try again."));
    } finally {
      setSaving(false);
    }
  };

  const peopleOptions = people.map((person) => ({ value: person.id, label: person.id === me.id ? `${person.name} (me)` : person.name }));
  const footer = <>
    <button type="button" className="dashboard-action dashboard-action--secondary" onClick={onClose} disabled={saving}>Cancel</button>
    <button type="submit" form={`${id}-form`} className="dashboard-action dashboard-action--primary" disabled={saving}>
      {saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}{task ? "Save task" : "Create task"}
    </button>
  </>;

  return <SidePanel open={open} onClose={onClose} busy={saving} size="lg" title={task ? `Edit ${task.label}` : "New task"}
    description={progressOnly ? "You can update the status, checklist and what's blocking it. Whoever gave you the task can change the rest." : undefined} footer={footer}>
    <form id={`${id}-form`} className="tk-form" onSubmit={submit} noValidate>
      {error && <p className="tk-form__error" role="alert">{error}</p>}
      {!progressOnly && <>
        <label className="tk-field">
          <span>Title</span>
          <input data-modal-initial-focus value={form.title} maxLength={160} required onChange={(event) => set("title", event.target.value)} placeholder="What needs to be done?" />
        </label>
        <label className="tk-field">
          <span>Details <em>Optional</em></span>
          <textarea rows={4} value={form.description} maxLength={5000} onChange={(event) => set("description", event.target.value)} placeholder="Context, the expected result, who to ask…" />
        </label>
        {isLead && <div className="tk-field">
          <span id={`${id}-people`}>Who is doing it</span>
          <CustomSelect multiple searchable aria-labelledby={`${id}-people`} value={form.assigneeIds} options={peopleOptions}
            onChange={(value) => set("assigneeIds", value)} placeholder="Choose people" />
        </div>}
        <div className="tk-form__row">
          <div className="tk-field">
            <span id={`${id}-priority`}>Priority</span>
            <CustomSelect aria-labelledby={`${id}-priority`} value={form.priority} onChange={(value) => set("priority", value)}
              options={Object.entries(PRIORITY).map(([value, meta]) => ({ value, label: meta.label }))} />
          </div>
          <div className="tk-field">
            <span id={`${id}-due`}>Due date <em>Optional</em></span>
            <DateField aria-labelledby={`${id}-due`} value={form.dueDate} clearable onChange={(event) => set("dueDate", event.target.value)} />
            <div className="tk-shortcuts" role="group" aria-label="Quick due dates">
              {dueShortcuts().map((entry) => <button key={entry.label} type="button" className="tk-shortcut" aria-pressed={form.dueDate === entry.date} onClick={() => set("dueDate", entry.date)}>{entry.label}</button>)}
            </div>
          </div>
          <label className="tk-field">
            <span>Due time <em>Optional</em></span>
            <input type="time" value={form.dueTime} disabled={!form.dueDate} onChange={(event) => set("dueTime", event.target.value)} />
          </label>
        </div>
      </>}
      {task && <div className="tk-form__row">
        <div className="tk-field">
          <span id={`${id}-status`}>Status</span>
          <CustomSelect aria-labelledby={`${id}-status`} value={form.status} onChange={(value) => set("status", value)}
            options={Object.entries(STATUS).map(([value, meta]) => ({ value, label: meta.label }))} />
        </div>
        {form.status === "blocked" && <label className="tk-field tk-field--wide">
          <span>What is blocking it?</span>
          <input required data-error-missing="Say what is blocking this task, so someone can help." value={form.blockedReason} maxLength={500} onChange={(event) => set("blockedReason", event.target.value)} placeholder="Waiting for the client's logo files" />
        </label>}
      </div>}

      <fieldset className="tk-field">
        <legend>Checklist <em>Optional</em></legend>
        <ul className="tk-checklist-edit">
          {form.checklist.map((item, index) => <li key={item.id || index}>
            <input type="checkbox" checked={item.done} aria-label={`Done: ${item.text || `item ${index + 1}`}`}
              onChange={(event) => set("checklist", form.checklist.map((entry, at) => (at === index ? { ...entry, done: event.target.checked } : entry)))} />
            <input value={item.text} maxLength={300} disabled={progressOnly} aria-label={`Checklist item ${index + 1}`}
              onChange={(event) => set("checklist", form.checklist.map((entry, at) => (at === index ? { ...entry, text: event.target.value } : entry)))} />
            {!progressOnly && <button type="button" className="tk-icon-button" aria-label={`Remove item ${index + 1}`} onClick={() => set("checklist", form.checklist.filter((_, at) => at !== index))}><Trash2 size={15} aria-hidden="true" /></button>}
          </li>)}
        </ul>
        {!progressOnly && form.checklist.length < 50 && <button type="button" className="tk-add" onClick={() => set("checklist", [...form.checklist, { text: "", done: false }])}><Plus size={15} aria-hidden="true" />Add an item</button>}
      </fieldset>

      {!progressOnly && <>
        <fieldset className="tk-field">
          <legend>Links <em>Files are shared as links</em></legend>
          <ul className="tk-links-edit">
            {form.links.map((link, index) => <li key={index}>
              <input value={link.url} placeholder="https://drive.google.com/…" aria-label={`Link ${index + 1} address`}
                onChange={(event) => set("links", form.links.map((entry, at) => (at === index ? { ...entry, url: event.target.value } : entry)))} />
              <input value={link.label} maxLength={80} placeholder="Name (optional)" aria-label={`Link ${index + 1} name`}
                onChange={(event) => set("links", form.links.map((entry, at) => (at === index ? { ...entry, label: event.target.value } : entry)))} />
              <button type="button" className="tk-icon-button" aria-label={`Remove link ${index + 1}`} onClick={() => set("links", form.links.filter((_, at) => at !== index))}><Trash2 size={15} aria-hidden="true" /></button>
            </li>)}
          </ul>
          {form.links.length < 10 && <button type="button" className="tk-add" onClick={() => set("links", [...form.links, { url: "", label: "" }])}><Plus size={15} aria-hidden="true" />Add a link</button>}
        </fieldset>
        <div className="tk-form__row">
          <div className="tk-field">
            <span id={`${id}-repeat`}>Repeat</span>
            <CustomSelect aria-labelledby={`${id}-repeat`} value={form.repeat} onChange={(value) => set("repeat", value)}
              options={Object.entries(REPEAT).map(([value, label]) => ({ value, label }))} />
          </div>
          <label className="tk-field">
            <span>Estimate (hours) <em>Optional</em></span>
            <input type="number" min="0" max="999" step="0.25" inputMode="decimal" value={form.estimateHours} onChange={(event) => set("estimateHours", event.target.value)} />
          </label>
          <label className="tk-field">
            <span>Labels <em>Comma separated</em></span>
            <input value={form.labels} onChange={(event) => set("labels", event.target.value)} placeholder="seo, client name" />
          </label>
        </div>
        {form.repeat !== "none" && <p className="tk-hint">When it's marked done, the next copy appears with the next due date{form.repeat === "daily" ? " (Sundays are skipped)" : ""}.</p>}
      </>}
    </form>
  </SidePanel>;
}
