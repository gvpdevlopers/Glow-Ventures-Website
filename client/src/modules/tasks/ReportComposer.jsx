import { useId, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { SidePanel } from "../../components/dash";
import tasksService from "./tasksService";
import { STATUS, errorText, formatLongDay, timeLabel, useTasks } from "./shared";

const MOVES = ["todo", "in_progress", "review", "done"];

/**
 * Write or edit one report. `slot` comes from the day board; `tasks` are my open tasks, whose
 * status I can move from here; `suggestion` pre-fills the first answer (yesterday's plan).
 */
export default function ReportComposer({ open, date, slot, tasks = [], suggestion = "", onClose, onSent }) {
  const { reportFields } = useTasks();
  const fields = reportFields[slot.kind] || [];
  const existing = slot.report;
  const [answers, setAnswers] = useState(() => {
    const start = Object.fromEntries(fields.map((field) => [field.key, existing?.answers?.[field.key] || ""]));
    if (!existing && suggestion && fields[0]) start[fields[0].key] = suggestion;
    return start;
  });
  const [hours, setHours] = useState(existing?.hours ?? "");
  const [moves, setMoves] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const id = useId();
  const movable = tasks.filter((task) => task.rights && task.status !== "blocked");

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    const required = fields.find((field) => field.required && !answers[field.key]?.trim());
    if (required) { setError(`Answer "${required.label}"`); return; }
    setSaving(true);
    try {
      const taskUpdates = Object.entries(moves).filter(([taskId, status]) => tasks.find((task) => task._id === taskId)?.status !== status).map(([taskId, status]) => ({ taskId, status }));
      const { report } = await tasksService.sendReport(date, slot.key, { answers, hours: slot.kind === "end" && hours !== "" ? Number(hours) : null, taskUpdates });
      toast.success(existing ? `${slot.label} report updated` : `${slot.label} report sent`);
      onSent?.(report);
    } catch (failure) {
      setError(errorText(failure, "Couldn't send the report. Try again."));
    } finally {
      setSaving(false);
    }
  };

  const footer = <>
    <button type="button" className="dashboard-action dashboard-action--secondary" onClick={onClose} disabled={saving}>Cancel</button>
    <button type="submit" form={`${id}-form`} className="dashboard-action dashboard-action--primary" disabled={saving}>
      {saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}{existing ? "Update report" : "Send report"}
    </button>
  </>;

  return <SidePanel open={open} onClose={onClose} busy={saving} size="lg" footer={footer}
    title={`${slot.label} report`} description={`${formatLongDay(date)} · due ${timeLabel(slot.due)}${slot.state === "missed" ? " · it will show as late" : ""}`}>
    <form id={`${id}-form`} className="tk-form" onSubmit={submit} noValidate>
      {error && <p className="tk-form__error" role="alert">{error}</p>}
      {fields.map((field, index) => <label key={field.key} className="tk-field">
        <span>{field.label}{!field.required && <em>Optional</em>}</span>
        <textarea rows={field.required ? 5 : 3} maxLength={3000} value={answers[field.key]} {...(index === 0 ? { "data-modal-initial-focus": true } : {})}
          onChange={(event) => setAnswers((current) => ({ ...current, [field.key]: event.target.value }))} />
        {index === 0 && suggestion && !existing && <small className="tk-hint">Filled in from your plan yesterday. Edit it to match today.</small>}
      </label>)}
      {slot.kind === "end" && <label className="tk-field tk-field--narrow">
        <span>Hours worked today <em>Optional</em></span>
        <input type="number" min="0" max="16" step="0.25" inputMode="decimal" value={hours} onChange={(event) => setHours(event.target.value)} />
      </label>}
      {movable.length > 0 && <fieldset className="tk-field">
        <legend>Update your tasks <em>Optional</em></legend>
        <ul className="tk-moves">
          {movable.map((task) => <li key={task._id}>
            <span className="tk-moves__task"><span className="tk-label">{task.label}</span>{task.title}</span>
            <select aria-label={`Status of ${task.label}`} value={moves[task._id] || task.status} onChange={(event) => setMoves((current) => ({ ...current, [task._id]: event.target.value }))}>
              {MOVES.map((status) => <option key={status} value={status}>{STATUS[status].label}</option>)}
            </select>
          </li>)}
        </ul>
        <small className="tk-hint">To mark a task blocked, open it and say what is blocking it.</small>
      </fieldset>}
    </form>
  </SidePanel>;
}
