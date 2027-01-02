import type { SupportRequest, Urgency } from "./types";
import { TERMINAL_STATUSES } from "./types";

export const HOUR = 60 * 60 * 1000;
export const CHECK_WINDOW = 24 * HOUR;
export const REFUND_WINDOW = 72 * HOUR;
export const DUE_SOON = 2 * HOUR;

export function addHours(iso: string, hours: number) {
  return new Date(new Date(iso).getTime() + hours * HOUR).toISOString();
}

const ZONE = "Asia/Kolkata";

export function formatClock(iso: string | null, now = Date.now()) {
  if (!iso) return "—";
  // The hub's style everywhere: "31 Dec, 10:15 am", India time.
  const d = new Date(iso);
  const year = (value: Date) => value.toLocaleDateString("en-IN", { year: "numeric", timeZone: ZONE });
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: ZONE,
    year: year(d) === year(new Date(now)) ? undefined : "numeric",
  });
}

export function formatDuration(ms: number) {
  const abs = Math.abs(ms);
  const h = Math.floor(abs / HOUR);
  const m = Math.floor((abs % HOUR) / 60000);
  if (h >= 48) {
    const d = Math.floor(h / 24);
    const rh = h % 24;
    return rh ? `${d}d ${rh}h` : `${d}d`;
  }
  if (h > 0) return m ? `${h}h ${m}m` : `${h}h`;
  if (m > 0) return `${m}m`;
  return "now";
}

export function urgency(req: SupportRequest, now = Date.now()): Urgency {
  if (TERMINAL_STATUSES.includes(req.status)) return "closed";
  if (req.firstRaisedAt) {
    const elapsed = now - new Date(req.firstRaisedAt).getTime();
    if (elapsed >= REFUND_WINDOW) return "refund";
  }
  if (
    req.nextCheckAt &&
    (req.status === "in_progress" || req.status === "raised_again")
  ) {
    const due = new Date(req.nextCheckAt).getTime();
    if (now >= due) return "overdue";
    if (due - now <= DUE_SOON) return "due_soon";
  }
  if (req.status === "pending" || req.status === "pending_again" || req.status === "sent_to_admin") {
    return "waiting_senior";
  }
  return "on_track";
}


/** A check can be due even when the request is also in the refund-review window. */
export function isCheckDue(req: SupportRequest, now = Date.now()) {
  if (TERMINAL_STATUSES.includes(req.status) || !req.nextCheckAt || !["in_progress", "raised_again"].includes(req.status)) return false;
  const due = new Date(req.nextCheckAt).getTime();
  return Number.isFinite(due) && due - now <= DUE_SOON;
}

export function refundSuggested(req: SupportRequest, now = Date.now()) {
  return urgency(req, now) === "refund";
}

export function hoursSinceFirstRaise(req: SupportRequest, now = Date.now()) {
  if (!req.firstRaisedAt) return 0;
  return (now - new Date(req.firstRaisedAt).getTime()) / HOUR;
}
