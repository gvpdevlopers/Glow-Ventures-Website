import { useState } from "react";
import { toast } from "sonner";
import CustomSelect from "../../components/CustomSelect";
import tasksService from "./tasksService";
import { STATUS, addDays, errorText, officeToday, useTasks } from "./shared";

// Blocked needs a reason for each task, so it is set one task at a time.
const STATUS_OPTIONS = ["todo", "in_progress", "review", "done", "cancelled"].map((value) => ({ value, label: STATUS[value].label }));

function dueOptions() {
  const today = officeToday();
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();
  return [{ value: today, label: "Today" }, { value: addDays(today, 1), label: "Tomorrow" },
    { value: addDays(today, ((8 - weekday) % 7) || 7), label: "Next Monday" }, { value: "none", label: "No due date" }];
}

/**
 * Rises when tasks are ticked in the list: one status, due day or person for all of them.
 * Each task is saved on its own, so one that changed meanwhile or isn't yours to edit is skipped and counted.
 */
export default function TaskBulkBar({ selected, onDone, onClear }) {
  const { isLead, people, me } = useTasks();
  const [busy, setBusy] = useState(false);
  const count = selected.length;
  const editable = selected.filter((task) => task.rights === "all");

  const apply = async (changesFor, targets, what) => {
    if (!targets.length || busy) return;
    setBusy(true);
    const saved = [];
    let failed = 0;
    let reason = "";
    for (const task of targets) {
      try {
        saved.push((await tasksService.updateTask(task._id, task.version, changesFor(task))).task);
      } catch (failure) {
        failed += 1;
        reason = errorText(failure, "");
      }
    }
    setBusy(false);
    const skipped = count - targets.length;
    if (saved.length) toast.success(`${what} for ${saved.length} ${saved.length === 1 ? "task" : "tasks"}${skipped ? `. ${skipped} you can't change were left as they were` : ""}.`);
    if (failed) toast.error(`${failed} ${failed === 1 ? "task wasn't" : "tasks weren't"} changed.${reason ? ` ${reason}` : ""}`);
    onDone(saved);
  };

  const setStatus = (status) => apply(() => ({ status }), selected.filter((task) => task.rights && task.status !== status), `Moved to ${STATUS[status].label}`);
  const setDue = (value) => apply(() => ({ dueDate: value === "none" ? null : value, ...(value === "none" ? { dueTime: null } : {}) }), editable,
    value === "none" ? "Due date removed" : `Due ${dueOptions().find((option) => option.value === value).label.toLowerCase()}`);
  const setPerson = (id) => apply(() => ({ assigneeIds: [id] }), editable.filter((task) => !(task.assignees.length === 1 && task.assignees[0].id === id)),
    `Given to ${people.find((person) => person.id === id)?.name || "them"}`);

  return <div className="dash-savebar" data-visible={count > 0 || undefined} aria-hidden={!count}>
    <p className="text-sm font-medium text-text-primary" role="status">{count ? `${count} selected` : ""}{busy ? " · Saving…" : ""}</p>
    <div className="flex flex-wrap items-center gap-2">
      <div className="w-[170px]"><CustomSelect compact aria-label="Move the selected tasks to" placeholder="Move to…" value="" disabled={!count || busy} options={STATUS_OPTIONS} onChange={setStatus} /></div>
      <div className="w-[170px]"><CustomSelect compact aria-label="Due date for the selected tasks" placeholder="Due…" value="" disabled={!editable.length || busy} options={dueOptions()} onChange={setDue} /></div>
      {isLead && <div className="w-[190px]"><CustomSelect compact searchable aria-label="Give the selected tasks to" placeholder="Give to…" value="" disabled={!editable.length || busy}
        options={people.map((person) => ({ value: person.id, label: person.id === me.id ? `${person.name} (me)` : person.name }))} onChange={setPerson} /></div>}
      <button type="button" className="dashboard-action dashboard-action--secondary" tabIndex={count ? undefined : -1} onClick={onClear} disabled={busy}>Clear</button>
    </div>
  </div>;
}
