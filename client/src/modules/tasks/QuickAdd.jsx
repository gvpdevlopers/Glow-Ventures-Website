import { useState } from "react";
import { Loader2, Plus, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import tasksService from "./tasksService";
import { parseQuickTask } from "./quickAddText";
import { errorText, officeToday } from "./shared";

const dayName = (iso, today) => (iso === today ? "today"
  : new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }));

/** One line to add a task for yourself: type and press Enter. "More" opens the full form with the text. */
export default function QuickAdd({ me, onAdded, onMore, variant = "inline" }) {
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const today = officeToday();
  const parsed = parseQuickTask(text, today);

  const submit = async (event) => {
    event.preventDefault();
    if (!parsed.title || saving) return;
    setSaving(true);
    try {
      const saved = await tasksService.createTask({ title: parsed.title, assigneeIds: [me.id], priority: "normal", dueDate: parsed.dueDate || null });
      toast.success(`Task ${saved.task.label} added${parsed.dueDate ? `, due ${dayName(parsed.dueDate, today)}` : ""}`);
      setText("");
      onAdded?.(saved.task);
    } catch (failure) {
      toast.error(errorText(failure, "Couldn't add the task. Try again."));
    } finally {
      setSaving(false);
    }
  };

  return <form className="tk-quickadd" data-variant={variant} onSubmit={submit}>
    <label className="tk-quickadd__field">
      <Plus size={16} aria-hidden="true" className="tk-quickadd__icon" />
      <span className="sr-only">Add a task for yourself</span>
      <input value={text} maxLength={160} onChange={(event) => setText(event.target.value)} enterKeyHint="done"
        placeholder="Add a task" />
      {parsed.dueDate && <span className="tk-quickadd__due" aria-live="polite">Due {dayName(parsed.dueDate, today)}</span>}
    </label>
    {(parsed.title || saving) && <button type="submit" className="dashboard-action dashboard-action--primary tk-quickadd__add" disabled={saving}>
      {saving ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : null}Add
    </button>}
    <button type="button" className="dashboard-action dashboard-action--secondary tk-quickadd__more" onClick={() => onMore(parsed)}
      aria-label="New task with all details"><SlidersHorizontal size={15} aria-hidden="true" /><span className="tk-quickadd__more-text">More</span></button>
  </form>;
}
