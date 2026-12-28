import { CheckCircle2, Clock3, Loader2, RotateCcw, XCircle } from "lucide-react";
import { useChangeCue } from "../hooks/useChangeCue";

// Colour only where someone has to act: a due payment is orange (never confused with the amber
// order status "Pending"), a failed one red. Done payments stay neutral with a green tick.
const NEUTRAL = "border-zinc-200 bg-zinc-50 text-zinc-700";
const statuses = {
  paid: ["Payment done", CheckCircle2, NEUTRAL, "text-emerald-600"],
  collected: ["Payment done", CheckCircle2, NEUTRAL, "text-emerald-600"],
  pending: ["Payment due", Clock3, "border-orange-200 bg-orange-50 text-orange-700"],
  processing: ["Processing", Loader2, NEUTRAL],
  failed: ["Failed", XCircle, "border-red-200 bg-red-50 text-red-700"],
  refunded: ["Refunded", RotateCcw, NEUTRAL],
};

// `labelled` spells out "Payment" where the badge sits next to an order status badge.
export default function PaymentStatusBadge({ status, labelled = false }) {
  const cue = useChangeCue(String(status ?? ""));
  const normalized = String(status || "unknown").toLowerCase();
  const [label, Icon, style, iconTone = ""] = statuses[normalized] || [
    normalized.replace(/_/g, " ").replace(/^\s*\w/, (letter) => letter.toUpperCase()),
    Clock3, "border-zinc-200 bg-zinc-50 text-zinc-600",
  ];
  return (
    <span key={cue.key} aria-label={`Payment: ${label}`} className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${style}${cue.changed ? " status-badge--changed" : ""}`}>
      <Icon size={12} className={`shrink-0 ${iconTone}`} aria-hidden="true" />
      <span>{labelled && !label.startsWith("Payment") ? `Payment ${label.toLowerCase()}` : label}</span>
    </span>
  );
}
