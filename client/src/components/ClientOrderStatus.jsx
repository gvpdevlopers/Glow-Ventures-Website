import { Activity, CheckCircle2, Clock3, XCircle } from "lucide-react";
import { useChangeCue } from "../hooks/useChangeCue";

// One line for clients about where their order is, with the payment in the same sentence:
// "In progress, payment received". Processing and In progress read the same to a client (owner
// decision D1); stored statuses and staff screens keep both.
// Colour only where someone has to act: red when something failed, orange when a payment is due,
// amber when the order waits on the client. Everything else stays neutral.
const ATTENTION = "border-amber-200 bg-amber-50 text-amber-700";
const DUE = "border-orange-200 bg-orange-50 text-orange-700";
const FAILED = "border-danger-border bg-danger-bg text-red-700";
const NEUTRAL = "border-border bg-surface-soft text-text-secondary";

const STAGES = {
  pending: ["Pending", Clock3, ATTENTION],
  pending_start: ["Pending start", Clock3, ATTENTION],
  on_hold: ["On hold", Clock3, ATTENTION],
  scheduled: ["Scheduled", Clock3],
  confirmed: ["Confirmed", CheckCircle2, null, "text-info"],
  processing: ["In progress", Activity, null, "text-info"],
  in_progress: ["In progress", Activity, null, "text-info"],
  completed: ["Completed", CheckCircle2, null, "text-emerald-600"],
  delivered: ["Delivered", CheckCircle2, null, "text-emerald-600"],
  cancelled: ["Cancelled", XCircle, null, "text-text-subtle"],
  rejected: ["Rejected", XCircle, null, "text-text-subtle"],
  failed: ["Failed", XCircle, FAILED],
  period_ended: ["Period ended", Clock3],
};

const PAID = new Set(["paid", "collected", "completed", "success", "successful"]);
const PAYMENTS = { pending: "payment due", processing: "payment processing", failed: "payment failed", refunded: "refunded" };

/** paymentDone: the caller already knows the payment is settled (a collected COD order, for example). */
export default function ClientOrderStatus({ status, payment, paymentDone = false }) {
  const stageKey = String(status || "").toLowerCase();
  const pay = paymentDone ? "paid" : String(payment || "").toLowerCase();
  const [stage, StageIcon, stageStyle, iconTone = ""] = STAGES[stageKey]
    || [stageKey ? stageKey.replace(/_/g, " ").replace(/^\w/, (letter) => letter.toUpperCase()) : "Received", Clock3];
  const clause = PAID.has(pay) ? "payment received" : PAYMENTS[pay] || "";
  const text = clause ? `${stage}, ${clause}` : stage;
  const style = stageKey === "failed" || pay === "failed" ? FAILED
    : pay === "pending" && !["cancelled", "rejected"].includes(stageKey) ? DUE
      : stageStyle || NEUTRAL;
  const Icon = pay === "failed" ? XCircle : pay === "pending" && style === DUE ? Clock3 : StageIcon;
  const cue = useChangeCue(text);
  return (
    <span key={cue.key} className={`inline-flex max-w-full shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${style}${cue.changed ? " status-badge--changed" : ""}`}>
      <Icon size={12} className={`shrink-0 ${style === NEUTRAL ? iconTone : ""}`} aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
}
