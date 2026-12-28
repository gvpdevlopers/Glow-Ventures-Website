import { createContext, useContext } from "react";
import { toast } from "sonner";
import { withUndo } from "../../utils/undo";
import tasksService from "./tasksService";

// Labels, formatting and the module's shared data (who I am, the team, settings),
// loaded once by TasksModule and read with useTasks().

export const TasksContext = createContext(null);
export const useTasks = () => useContext(TasksContext);

export const TIME_ZONE = "Asia/Kolkata";
const RANK = { view: 1, edit: 2, manage: 3 };
export const atLeast = (level, needed) => (RANK[level] || 0) >= RANK[needed];

export const STATUS = {
  todo: { label: "To do", tone: "neutral" },
  in_progress: { label: "In progress", tone: "active" },
  blocked: { label: "Blocked", tone: "danger" },
  review: { label: "In review", tone: "info" },
  done: { label: "Done", tone: "success" },
  cancelled: { label: "Cancelled", tone: "muted" },
};
export const BOARD_COLUMNS = ["todo", "in_progress", "blocked", "review", "done"];
export const PRIORITY = {
  urgent: { label: "Urgent", rank: 0 },
  high: { label: "High", rank: 1 },
  normal: { label: "Normal", rank: 2 },
  low: { label: "Low", rank: 3 },
};
export const REPEAT = { none: "Does not repeat", daily: "Every workday", weekly: "Every week", monthly: "Every month" };

export const SLOT_STATE = {
  done: { label: "Sent", tone: "success" },
  late: { label: "Sent late", tone: "warning" },
  missed: { label: "Missed", tone: "danger" },
  due: { label: "Due now", tone: "warning" },
  upcoming: { label: "Later", tone: "neutral" },
  off: { label: "Excused", tone: "muted" },
};

const pad = (value) => String(value).padStart(2, "0");

/** Today's office date in India, "YYYY-MM-DD". */
export function officeToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return parts;
}
export const addDays = (date, days) => {
  const [y, m, d] = date.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + days));
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
};
export const monthOf = (date) => date.slice(0, 7);
export const addMonths = (month, step) => {
  const [y, m] = month.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1 + step, 1));
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}`;
};

const asDate = (date) => new Date(`${date}T12:00:00Z`);
export const formatDay = (date, options = {}) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC", ...options }).format(asDate(date));
export const formatLongDay = (date) => new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(asDate(date));
export const formatMonth = (month) => new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(asDate(`${month}-01`));
export const formatTime = (value) => new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: TIME_ZONE }).format(new Date(value));
export const formatDateTime = (value) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: TIME_ZONE }).format(new Date(value));
export function timeLabel(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return `${((hours + 11) % 12) + 1}:${pad(minutes)} ${hours < 12 ? "am" : "pm"}`;
}

/** "Today", "Tomorrow", "Yesterday", "Mon 29 Dec". */
export function relativeDay(date, today = officeToday()) {
  if (!date) return "";
  if (date === today) return "Today";
  if (date === addDays(today, 1)) return "Tomorrow";
  if (date === addDays(today, -1)) return "Yesterday";
  return formatDay(date, { weekday: "short" });
}

/** How long until (or since) an instant, in words. */
export function untilLabel(at, now = Date.now()) {
  const minutes = Math.round((new Date(at).getTime() - now) / 60000);
  const size = Math.abs(minutes);
  const words = size < 60 ? `${size} min` : `${Math.floor(size / 60)} h ${size % 60 ? `${size % 60} min` : ""}`.trim();
  return minutes >= 0 ? `in ${words}` : `${words} ago`;
}

export const initials = (name = "") => name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() || "").join("") || "?";

export const errorText = (error, fallback) => error?.response?.data?.message || fallback;
export const isConflict = (error) => error?.response?.status === 409;

export const DUE_TONE = (task, today) => (task.overdue ? "danger" : task.dueDate === today && !["done", "cancelled"].includes(task.status) ? "warning" : undefined);

const MOVED = { todo: "moved back to To do", in_progress: "started", review: "sent for review", done: "marked done", cancelled: "cancelled" };

/**
 * Changes a task's status at once and saves it when the Undo toast closes (owner decision D3).
 * change(task, { pending }) is called with the new task straight away and with the old one on Undo or a
 * failed save (pending: true, nothing saved yet), then with the saved task once the server answers.
 */
export function moveTask(task, status, change) {
  const before = task;
  change?.({ ...task, status }, { pending: true });
  withUndo({
    key: `task:${task._id}`,
    message: `${task.label} ${MOVED[status] || "updated"}.`,
    commit: () => tasksService.updateTask(task._id, task.version, { status }),
    undo: () => change?.(before, { pending: true }),
    failed: (failure) => (isConflict(failure) ? "This task changed meanwhile. Refresh to see the latest." : errorText(failure, "Couldn't update the task.")),
    done: (result) => {
      if (result?.task) change?.(result.task);
      if (status === "done" && task.repeat) toast.success(`The next copy of ${task.label} has been added.`);
    },
  });
}
