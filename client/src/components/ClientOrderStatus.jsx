import { Activity, CheckCircle2, Clock3, XCircle } from "lucide-react";
import { useChangeCue } from "../hooks/useChangeCue";

// Where a client's order is and whether it is paid, as two short labels: "In progress" and "Paid".
// Processing and In progress read the same to a client (owner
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

/** paymentDone: the caller already knows the payment is settled (a collected COD order, for example). */
export default function ClientOrderStatus({ status, payment, paymentDone = false }) {
  const stageKey = String(status || "").toLowerCase();
  const pay = paymentDone ? "paid" : String(payment || "").toLowerCase();
  const [stage, StageIcon, stageStyle, iconTone = ""] = STAGES[stageKey]
    || [stageKey ? stageKey.replace(/_/g, " ").replace(/^\w/, (letter) => letter.toUpperCase()) : "Received", Clock3];
  // Two short labels, easier to scan than one sentence: where the order is, then the payment.
  const paid = PAID.has(pay);
  const payText = paid ? "Paid" : { pending: "Payment due", processing: "Payment processing", failed: "Payment failed", refunded: "Refunded" }[pay] || "";
  const text = payText ? `${stage}, ${payText.toLowerCase()}` : stage;
  const stopped = ["cancelled", "rejected"].includes(stageKey);
  const payStyle = pay === "failed" ? FAILED : pay === "pending" && !stopped ? DUE : NEUTRAL;
  const stageClass = stageKey === "failed" ? FAILED : stageStyle || NEUTRAL;
  const PayIcon = pay === "failed" ? XCircle : paid ? CheckCircle2 : Clock3;
  const cue = useChangeCue(text);
  const pill = "inline-flex max-w-full shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium";
  return (
    <span key={cue.key} className={`inline-flex max-w-full flex-wrap items-center justify-end gap-1.5${cue.changed ? " status-badge--changed" : ""}`}>
      <span className={`${pill} ${stageClass}`}>
        <StageIcon size={12} className={`shrink-0 ${stageClass === NEUTRAL ? iconTone : ""}`} aria-hidden="true" />
        <span>{stage}</span>
      </span>
      {payText && !stopped && <span className={`${pill} ${payStyle}`}>
        <PayIcon size={12} className={`shrink-0 ${paid ? "text-emerald-600" : ""}`} aria-hidden="true" />
        <span><span className="sr-only">, </span>{payText}</span>
      </span>}
    </span>
  );
}
