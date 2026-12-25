import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, ListChecks, Loader2, MessageSquare, Play, Repeat2 } from "lucide-react";
import { toast } from "sonner";
import tasksService from "./tasksService";
import { errorText, isConflict } from "./shared";
import { Avatar, DueLabel, PriorityMark, StatusPill } from "./ui";

/** The next step for the quick button: start what hasn't started, finish what has. */
const nextStep = (task) => (task.status === "todo" ? { status: "in_progress", label: "Start", icon: Play }
  : ["in_progress", "review"].includes(task.status) ? { status: "done", label: "Done", icon: Check } : null);

/** One task in a list: what it is, who has it, when it's due, and one button for the next step. */
export default function TaskRow({ task, today, onChange, showPeople = false }) {
  const [busy, setBusy] = useState(false);
  const step = task.rights ? nextStep(task) : null;
  const move = async () => {
    setBusy(true);
    try {
      const { task: saved } = await tasksService.updateTask(task._id, task.version, { status: step.status });
      toast.success(step.status === "done" ? `${task.label} done${task.repeat ? ", next copy added" : ""}` : `${task.label} started`);
      onChange?.(saved);
    } catch (failure) {
      toast.error(isConflict(failure) ? "This task changed meanwhile. Refresh to see the latest." : errorText(failure, "Couldn't update the task."));
    } finally {
      setBusy(false);
    }
  };
  const Icon = step?.icon;
  return <li className="tk-row" data-status={task.status}>
    <div className="tk-row__main">
      <Link to={`/m/tasks/t/${task._id}`} className="tk-row__title">
        <span className="tk-label">{task.label}</span>{task.title}
      </Link>
      <div className="tk-row__meta">
        <StatusPill status={task.status} />
        <PriorityMark priority={task.priority} />
        <DueLabel task={task} today={today} />
        {task.checklist?.length > 0 && <span className="tk-meta"><ListChecks size={13} aria-hidden="true" />{task.checklistDone}/{task.checklist.length}</span>}
        {task.comments > 0 && <span className="tk-meta"><MessageSquare size={13} aria-hidden="true" />{task.comments}<span className="sr-only"> comments</span></span>}
        {task.repeat && <span className="tk-meta" title="Repeats"><Repeat2 size={13} aria-hidden="true" /><span className="sr-only">Repeats</span></span>}
        {task.status === "blocked" && task.blockedReason && <span className="tk-meta tk-meta--danger">{task.blockedReason}</span>}
      </div>
    </div>
    {showPeople && <span className="tk-people" role="img" aria-label={`With ${task.assignees.map((person) => person.name).join(", ")}`}>
      {task.assignees.slice(0, 3).map((person) => <Avatar key={person.id} name={person.name} size="sm" />)}
      {task.assignees.length > 3 && <span className="tk-avatar tk-avatar--sm tk-avatar--more">+{task.assignees.length - 3}</span>}
    </span>}
    {step && <button type="button" className="tk-quick" onClick={move} disabled={busy} aria-label={`${step.label}: ${task.title}`}>
      {busy ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Icon size={14} aria-hidden="true" />}{step.label}
    </button>}
  </li>;
}
