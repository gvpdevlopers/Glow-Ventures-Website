import { Activity, CheckCircle2, Clock3, Settings2, XCircle } from "lucide-react";
import { useChangeCue } from "../hooks/useChangeCue";

// Colour only where someone has to act: amber means it is waiting on you. Normal states stay neutral,
// and a finished or stopped order says so with its icon colour alone.
const ATTENTION = "border-amber-200 bg-amber-50 text-amber-700";
const NEUTRAL = "border-zinc-200 bg-zinc-50 text-zinc-700";
const statuses = {
  pending: ["Pending", Clock3, ATTENTION],
  pending_start: ["Pending start", Clock3, ATTENTION],
  on_hold: ["On hold", Clock3, ATTENTION],
  scheduled: ["Scheduled", Clock3, NEUTRAL],
  confirmed: ["Confirmed", CheckCircle2, NEUTRAL],
  processing: ["Processing", Settings2, NEUTRAL],
  in_progress: ["In progress", Activity, NEUTRAL],
  completed: ["Completed", CheckCircle2, NEUTRAL, "text-emerald-600"],
  delivered: ["Delivered", CheckCircle2, NEUTRAL, "text-emerald-600"],
  cancelled: ["Cancelled", XCircle, NEUTRAL, "text-zinc-400"],
  rejected: ["Rejected", XCircle, NEUTRAL, "text-zinc-400"],
  failed: ["Failed", XCircle, "border-red-200 bg-red-50 text-red-700"],
  period_ended: ["Period ended", Clock3, NEUTRAL],
};

// Clients see Processing and In progress as one step (owner decision D1); staff see both.
export default function OrderStatusBadge({ status, client = false }) {
  const cue = useChangeCue(String(status ?? ""));
  const raw = String(status || "unknown").toLowerCase();
  const normalized = client && raw === "processing" ? "in_progress" : raw;
  const [label, Icon, style, iconTone = ""] = statuses[normalized] || [
    normalized.replace(/_/g, " ").replace(/^\s*\w/, (letter) => letter.toUpperCase()), Clock3, "border-zinc-200 bg-zinc-50 text-zinc-600",
  ];
  return (
    <span key={cue.key} className={`inline-flex max-w-full shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${style}${cue.changed ? " status-badge--changed" : ""}`}>
      <Icon size={12} className={`shrink-0 ${iconTone}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
