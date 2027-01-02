import { Flag } from "lucide-react";
import { DUE_TONE, PRIORITY, STATUS, initials, officeToday, relativeDay, timeLabel } from "./shared";

// Small pieces every Team Tasks screen uses.

export function Avatar({ name, size = "md" }) {
  return <span className={`tk-avatar tk-avatar--${size}`} aria-hidden="true">{initials(name)}</span>;
}

export function StatusPill({ status }) {
  const meta = STATUS[status] || STATUS.todo;
  return <span className="tk-pill" data-tone={meta.tone}>{meta.label}</span>;
}

/** Urgent, high and low show a small flag; normal shows only where a column expects a value (`always`). */
export function PriorityMark({ priority, always = false }) {
  if (!PRIORITY[priority] || (priority === "normal" && !always)) return null;
  return <span className="tk-priority" data-priority={priority}><Flag size={12} aria-hidden="true" />{PRIORITY[priority].label}</span>;
}

/** Due date in words, amber when today, red when overdue. */
export function DueLabel({ task, today = officeToday() }) {
  if (!task.dueDate) return null;
  return <span className="tk-due" data-tone={DUE_TONE(task, today)}>
    {task.overdue ? "Overdue · " : ""}{relativeDay(task.dueDate, today)}{task.dueTime ? `, ${timeLabel(task.dueTime)}` : ""}
  </span>;
}
