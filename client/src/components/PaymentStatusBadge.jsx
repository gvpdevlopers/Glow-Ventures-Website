import { CheckCircle2, Clock3, Loader2, RotateCcw, XCircle } from "lucide-react";
import { useChangeCue } from "../hooks/useChangeCue";

const statuses = {
  paid: ["Payment Done", CheckCircle2, "border-emerald-200 bg-emerald-50 text-emerald-700"],
  collected: ["Payment Done", CheckCircle2, "border-emerald-200 bg-emerald-50 text-emerald-700"],
  // "Payment due" in orange so it never reads as the amber order status "Pending".
  pending: ["Payment due", Clock3, "border-orange-200 bg-orange-50 text-orange-700"],
  processing: ["Processing", Loader2, "border-blue-200 bg-blue-50 text-blue-700"],
  failed: ["Failed", XCircle, "border-red-200 bg-red-50 text-red-700"],
  refunded: ["Refunded", RotateCcw, "border-blue-200 bg-blue-50 text-blue-700"],
};

// `labelled` spells out "Payment" where the badge sits next to an order status badge.
export default function PaymentStatusBadge({ status, labelled = false }) {
  const cue = useChangeCue(String(status ?? ""));
  const normalized = String(status || "unknown").toLowerCase();
  const [label, Icon, style] = statuses[normalized] || [
    normalized.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()),
    Clock3, "border-zinc-200 bg-zinc-50 text-zinc-600",
  ];
  return (
    <span key={cue.key} aria-label={`Payment: ${label}`} className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${style}${cue.changed ? " status-badge--changed" : ""}`}>
      <Icon size={12} className="shrink-0" aria-hidden="true" />
      <span>{labelled && !label.startsWith("Payment") ? `Payment ${label.toLowerCase()}` : label}</span>
    </span>
  );
}
