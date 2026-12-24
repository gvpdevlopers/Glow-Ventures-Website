import { useState } from "react";
import { CircleCheck, CircleDot } from "lucide-react";
import { STATUS_LABELS } from "./billingShared";

/** New responses stand out; reviewed ones step back. Once the status changes in place, the badge settles into it. */
export default function BillingStatus({ status }) {
  const [first] = useState(status);
  const [changed, setChanged] = useState(false);
  if (!changed && status !== first) setChanged(true);
  const Icon = status === "new" ? CircleDot : CircleCheck;
  return <span key={status} className={`hr-status${changed ? " status-badge--changed" : ""}`} data-status={status}>
    <Icon size={12} aria-hidden="true" />{STATUS_LABELS[status] || status}
  </span>;
}
