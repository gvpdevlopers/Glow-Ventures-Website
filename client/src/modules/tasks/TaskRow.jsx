import { RecordLink } from "../../components/dash";
import { Check, ListChecks, MessageSquare, Play, Repeat2 } from "lucide-react";
import RowMenu from "../../components/RowMenu";
import { BOARD_COLUMNS, STATUS, moveTask } from "./shared";
import { Avatar, DueLabel, PriorityMark, StatusPill } from "./ui";

/** The next step for the quick button: start what hasn't started, finish what has. */
const nextStep = (task) => (task.status === "todo" ? { status: "in_progress", label: "Start", icon: Play }
  : ["in_progress", "review"].includes(task.status) ? { status: "done", label: "Done", icon: Check } : null);

/**
 * "Move to…": every other status in one menu, for phones and keyboards (the board also takes drags).
 * Blocked asks for a reason, so it is offered only where onBlocked can open the form for it.
 */
export function TaskMoveMenu({ task, onChange, onBlocked }) {
  const items = BOARD_COLUMNS.filter((status) => status !== task.status && (status !== "blocked" || onBlocked))
    .map((status) => ({ key: status, label: `Move to ${STATUS[status].label}`,
      onSelect: () => (status === "blocked" ? onBlocked(task) : moveTask(task, status, onChange)) }));
  return <RowMenu label={`Move ${task.label}`} items={items} />;
}

/** One task in a list: what it is, who has it, when it's due, and one button for the next step. */
export default function TaskRow({ task, today, onChange, showPeople = false, hideStatus = false }) {
  const step = task.rights ? nextStep(task) : null;
  // The row changes at once; the change is sent when its toast closes, and Undo puts it back.
  const move = () => moveTask(task, step.status, onChange);
  const Icon = step?.icon;
  return <li className="tk-row" data-status={task.status} data-saved-key={`task:${task._id}`}>
    <div className="tk-row__main">
      <RecordLink to={`/m/tasks/t/${task._id}`} title={task.title} className="tk-row__title">
        <span className="tk-label">{task.label}</span><span data-record-title>{task.title}</span>
      </RecordLink>
      <div className="tk-row__meta">
        {!hideStatus && <StatusPill status={task.status} />}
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
    {step && <button type="button" className="tk-quick" onClick={move} aria-label={`${step.label}: ${task.title}`}>
      <Icon size={14} aria-hidden="true" />{step.label}
    </button>}
    {task.rights && <TaskMoveMenu task={task} onChange={onChange} />}
  </li>;
}
