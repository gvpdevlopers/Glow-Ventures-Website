import { Activity, CheckCircle2, Clock3, XCircle } from "lucide-react";
import { useChangeCue } from "../hooks/useChangeCue";

// Tinted labels, one rule hub-wide: amber while it waits or is held, blue while it is being worked on,
// green once done, grey once stopped, red when it failed.
const WAITING = "bg-warning-bg text-warning";
const MOVING = "bg-info-bg text-info";
const DONE = "bg-success-bg text-success";
const STOPPED = "bg-surface-muted text-text-secondary";
const statuses = {
  pending: ["Pending", Clock3, WAITING],
  pending_start: ["Pending start", Clock3, WAITING],
  on_hold: ["On hold", Clock3, WAITING],
  scheduled: ["Scheduled", Clock3, STOPPED],
  confirmed: ["Confirmed", CheckCircle2, STOPPED],
  processing: ["Confirmed", CheckCircle2, STOPPED],
  in_progress: ["In progress", Activity, MOVING],
  completed: ["Completed", CheckCircle2, DONE],
  delivered: ["Delivered", CheckCircle2, DONE],
  cancelled: ["Cancelled", XCircle, STOPPED],
  rejected: ["Rejected", XCircle, STOPPED],
  failed: ["Failed", XCircle, "bg-danger-bg text-danger"],
  period_ended: ["Period ended", Clock3, STOPPED],
};

// "processing" is shown as Confirmed: agreed, work not started. Clients see it and In progress as
// one step (owner decision D1); staff see both.
export default function OrderStatusBadge({ status, client = false }) {
  const cue = useChangeCue(String(status ?? ""));
  const raw = String(status || "unknown").toLowerCase();
  const normalized = client && raw === "processing" ? "in_progress" : raw;
  const [label, , style] = statuses[normalized] || [
    normalized.replace(/_/g, " ").replace(/^\s*\w/, (letter) => letter.toUpperCase()), Clock3, STOPPED,
  ];
  return (
    <span key={cue.key} className={`inline-flex max-w-full shrink-0 items-center rounded-md px-2.5 py-1 text-[0.8125rem] font-medium leading-tight ${style}${cue.changed ? " status-badge--changed" : ""}`}>
      <span className="truncate">{label}</span>
    </span>
  );
}
