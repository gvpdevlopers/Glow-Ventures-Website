import { useChangeCue } from "../hooks/useChangeCue";

// Tinted labels (Dec 2026 design), matching the order status labels: green once paid,
// amber while it is due, red when it failed, grey otherwise.
const DONE = "bg-success-bg text-success";
const DUE = "bg-warning-bg text-warning";
const QUIET = "bg-surface-muted text-text-secondary";
const statuses = {
  paid: ["Payment done", DONE],
  collected: ["Payment done", DONE],
  pending: ["Payment due", DUE],
  processing: ["Processing", QUIET],
  failed: ["Failed", "bg-danger-bg text-danger"],
  refunded: ["Refunded", QUIET],
};

// `labelled` spells out "Payment" where the badge sits next to an order status badge.
export default function PaymentStatusBadge({ status, labelled = false }) {
  const cue = useChangeCue(String(status ?? ""));
  const normalized = String(status || "unknown").toLowerCase();
  const [label, style] = statuses[normalized] || [
    normalized.replace(/_/g, " ").replace(/^\s*\w/, (letter) => letter.toUpperCase()), QUIET,
  ];
  return (
    <span key={cue.key} aria-label={`Payment: ${label}`} className={`inline-flex max-w-full shrink-0 items-center rounded-md px-2.5 py-1 text-[0.8125rem] font-medium leading-tight ${style}${cue.changed ? " status-badge--changed" : ""}`}>
      <span className="truncate">{labelled && !label.startsWith("Payment") ? `Payment ${label.toLowerCase()}` : label}</span>
    </span>
  );
}
