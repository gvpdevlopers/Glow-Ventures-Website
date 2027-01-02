import { RecordLink } from "../../components/dash";
import { Check, ChevronDown, ListChecks, MessageSquare, Play, Repeat2 } from "lucide-react";
import RowMenu from "../../components/RowMenu";
import { BOARD_COLUMNS, STATUS, moveTask } from "./shared";
import { Avatar, DueLabel, PriorityMark, StatusPill } from "./ui";

/** The next step for the quick button: start what hasn't started, finish what has. */
const nextStep = (task) => (task.status === "todo" ? { status: "in_progress", label: "Start", icon: Play }
  : ["in_progress", "review"].includes(task.status) ? { status: "done", label: "Done", icon: Check } : null);

const moveItems = (task, onChange, onBlocked) => BOARD_COLUMNS.filter((status) => status !== task.status && (status !== "blocked" || onBlocked))
  .map((status) => ({ key: status, label: `Move to ${STATUS[status].label}`,
    onSelect: () => (status === "blocked" ? onBlocked(task) : moveTask(task, status, onChange)) }));

/**
 * "Move to…": every other status in one menu, for phones and keyboards (the board also takes drags).
 * Blocked asks for a reason, so it is offered only where onBlocked can open the form for it.
 */
export function TaskMoveMenu({ task, onChange, onBlocked }) {
  return <RowMenu label={`Move ${task.label}`} items={moveItems(task, onChange, onBlocked)} />;
}

/** The task's status as a pill; with rights it opens the same "Move to" menu. */
export function StatusMenu({ task, onChange, onBlocked }) {
  if (!task.rights) return <StatusPill status={task.status} />;
  return <RowMenu label={`Status of ${task.label}: ${STATUS[task.status]?.label}. Change status`} items={moveItems(task, onChange, onBlocked)}
    triggerClassName="tk-status-trigger" trigger={<><StatusPill status={task.status} /><ChevronDown size={13} aria-hidden="true" /></>} />;
}

/** Who has it, as overlapping initials. */
export function People({ task }) {
  if (!task.assignees.length) return <span className="tk-people tk-people--none">No one</span>;
  return <span className="tk-people" role="img" aria-label={`With ${task.assignees.map((person) => person.name).join(", ")}`}>
    {task.assignees.slice(0, 3).map((person) => <Avatar key={person.id} name={person.name} size="sm" />)}
    {task.assignees.length > 3 && <span className="tk-avatar tk-avatar--sm tk-avatar--more">+{task.assignees.length - 3}</span>}
  </span>;
}

/**
 * One task in a list. `columns` lays it out as a table row (task, people, due, priority, status),
 * matching the header the Tasks list draws; without it (My day, Team today) it stays compact with
 * one quick button for the next step.
 */
export default function TaskRow({ task, today, onChange, onBlocked, showPeople = false, hideStatus = false, selected, onSelect, columns = false }) {
  const step = !columns && task.rights ? nextStep(task) : null;
  // The row changes at once; the change is sent when its toast closes, and Undo puts it back.
  const move = () => moveTask(task, step.status, onChange);
  const Icon = step?.icon;
  const extras = <>
    {task.checklist?.length > 0 && <span className="tk-meta"><ListChecks size={13} aria-hidden="true" />{task.checklistDone}/{task.checklist.length}</span>}
    {task.comments > 0 && <span className="tk-meta"><MessageSquare size={13} aria-hidden="true" />{task.comments}<span className="sr-only"> comments</span></span>}
    {task.repeat && <span className="tk-meta" title="Repeats"><Repeat2 size={13} aria-hidden="true" /><span className="sr-only">Repeats</span></span>}
    {(task.labels || []).slice(0, 2).map((label) => <span key={label} className="tk-tag">{label}</span>)}
    {task.status === "blocked" && task.blockedReason && <span className="tk-meta tk-meta--danger">{task.blockedReason}</span>}
  </>;
  const title = <RecordLink to={`/m/tasks/t/${task._id}`} title={task.title} className="tk-row__title">
    <span data-record-title>{task.title}</span><span className="tk-label tk-label--after">{task.label}</span>
  </RecordLink>;
  const pick = onSelect && (task.rights ? <input type="checkbox" className="tk-row__pick" checked={Boolean(selected)} onChange={() => onSelect(task)} aria-label={`Select ${task.title}`} />
    : <span className="tk-row__pick" aria-hidden="true" />);

  if (columns) return <li className="tk-row tk-row--cols" data-status={task.status} data-saved-key={`task:${task._id}`} data-selected={selected || undefined}>
    {pick}
    <div className="tk-row__main">{title}<div className="tk-row__meta">{extras}</div></div>
    <span className="tk-col tk-col--people">{showPeople ? <People task={task} /> : null}</span>
    <span className="tk-col tk-col--due">{task.dueDate ? <DueLabel task={task} today={today} /> : <span className="tk-none">No date</span>}</span>
    <span className="tk-col tk-col--priority"><PriorityMark priority={task.priority} always /></span>
    <span className="tk-col tk-col--status"><StatusMenu task={task} onChange={onChange} onBlocked={onBlocked} /></span>
  </li>;

  return <li className="tk-row" data-status={task.status} data-saved-key={`task:${task._id}`} data-selected={selected || undefined}>
    {pick}
    <div className="tk-row__main">
      {title}
      <div className="tk-row__meta">
        {!hideStatus && <StatusPill status={task.status} />}
        <PriorityMark priority={task.priority} />
        <DueLabel task={task} today={today} />
        {extras}
      </div>
    </div>
    {showPeople && <People task={task} />}
    {step && <button type="button" className="tk-quick" onClick={move} aria-label={`${step.label}: ${task.title}`}>
      <Icon size={14} aria-hidden="true" />{step.label}
    </button>}
    {task.rights && <TaskMoveMenu task={task} onChange={onChange} onBlocked={onBlocked} />}
  </li>;
}
