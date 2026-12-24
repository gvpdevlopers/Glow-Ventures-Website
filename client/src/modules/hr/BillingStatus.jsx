import { CircleCheck, CircleDot } from "lucide-react";
import { STATUS_LABELS } from "./billingShared";

/** New responses stand out; reviewed ones step back. */
export default function BillingStatus({ status }) {
  const Icon = status === "new" ? CircleDot : CircleCheck;
  return <span className="hr-status" data-status={status}>
    <Icon size={12} aria-hidden="true" />{STATUS_LABELS[status] || status}
  </span>;
}
