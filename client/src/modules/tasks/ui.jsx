import { DUE_TONE, PRIORITY, STATUS, initials, officeToday, relativeDay, timeLabel } from "./shared";

// Small pieces every Team Tasks screen uses.

export function Avatar({ name, size = "md" }) {
  return <span className={`tk-avatar tk-avatar--${size}`} aria-hidden="true">{initials(name)}</span>;
}

export function StatusPill({ status }) {
  const meta = STATUS[status] || STATUS.todo;
  return <span className="tk-pill" data-tone={meta.tone}>{meta.label}</span>;
}

export function PriorityMark({ priority }) {
  if (priority === "normal" || !PRIORITY[priority]) return null;
  return <span className="tk-priority" data-priority={priority}>{PRIORITY[priority].label}</span>;
}

/** Due date in words, amber when today, red when overdue. */
export function DueLabel({ task, today = officeToday() }) {
  if (!task.dueDate) return null;
  return <span className="tk-due" data-tone={DUE_TONE(task, today)}>
    {task.overdue ? "Overdue · " : ""}{relativeDay(task.dueDate, today)}{task.dueTime ? `, ${timeLabel(task.dueTime)}` : ""}
  </span>;
}
