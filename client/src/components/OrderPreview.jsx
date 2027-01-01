import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { SidePanel } from "./dash";
import CustomSelect from "./CustomSelect";
import StatusBadge from "./OrderStatusBadge";
import PaymentStatusBadge from "./PaymentStatusBadge";
import { amountOf, assigneeNameOf, clientNameOf, dueDayOf, isOverdue, paymentMethodName, serviceNameOf } from "../utils/orderListState";

// The statuses that can be switched from the preview. Cancelling stays on the order page:
// it can return ad credit and cannot be reopened.
const QUICK_STATUSES = [
  { value: "pending", label: "Pending" },
  { value: "processing", label: "Processing" },
  { value: "in_progress", label: "In progress" },
  { value: "on_hold", label: "On hold" },
  { value: "completed", label: "Completed" },
];

const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });
const dueFormat = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const placed = (value) => (value && !Number.isNaN(new Date(value).getTime()) ? dateFormat.format(new Date(value)) : "");

const typingIn = (element) => element instanceof HTMLElement
  && (["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName) || element.isContentEditable || Boolean(element.closest("[role=listbox], [aria-expanded=true]")));

/**
 * A quick look at one order beside the list: who, what, how much, and its status,
 * which can be changed here. J and K move to the next and previous order; Enter on
 * "Open order" (focused when the panel opens) goes to the full page.
 */
export default function OrderPreview({ order, orderPath, position, total, onStep, onClose, onStatus, team = null, onAssign = null }) {
  const step = useRef(onStep);
  useEffect(() => { step.current = onStep; });
  const open = Boolean(order);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented || typingIn(event.target)) return;
      const key = event.key.toLowerCase();
      if (key !== "j" && key !== "k") return;
      event.preventDefault();
      step.current(key === "j" ? 1 : -1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!order) return null;
  const items = order.items?.length ? order.items : [{ _id: "only", serviceSnapshot: order.serviceSnapshot, service: order.service }];
  const day = dueDayOf(order);
  const assignee = assigneeNameOf(order);
  const canQuickChange = QUICK_STATUSES.some((option) => option.value === order.orderStatus);
  const link = `${orderPath}/${order._id}`;

  return <SidePanel open title={order.orderNumber || "Order"} description={[placed(order.createdAt) && `Placed ${placed(order.createdAt)}`, total > 1 && position > 0 ? `${position} of ${total}` : ""].filter(Boolean).join(" · ")}
    onClose={onClose}
    footer={<>
      <span className="order-preview__keys" aria-hidden="true"><kbd>J</kbd><kbd>K</kbd> next, previous</span>
      <Link to={link} data-modal-initial-focus className="dashboard-action dashboard-action--primary">Open order</Link>
    </>}>
    <div className="order-preview">
      <section className="order-preview__status" aria-label="Status">
        <div className="order-preview__badges">
          <StatusBadge status={order.orderStatus} />
          <PaymentStatusBadge status={order.paymentStatus} />
        </div>
        {canQuickChange
          ? <div className="order-preview__change">
            <CustomSelect compact aria-label={`Change the status of ${order.orderNumber || "this order"}`} value={order.orderStatus}
              onChange={(value) => { if (value !== order.orderStatus) onStatus(order, value); }} options={QUICK_STATUSES} />
          </div>
          : <p className="order-preview__note">Change this status on the order page.</p>}
      </section>

      <dl className="order-preview__facts">
        <div><dt>Client</dt><dd>{clientNameOf(order)}{order.client?.email && <span className="order-preview__sub">{order.client.email}</span>}</dd></div>
        <div><dt>{items.length === 1 ? "Service" : `Services (${items.length})`}</dt>
          <dd>{items.length === 1 ? serviceNameOf(order) : <ul className="order-preview__items">
            {items.map((item, index) => <li key={item._id || index}>{item.serviceSnapshot?.name || item.service?.name || "Service"}</li>)}
          </ul>}</dd></div>
        <div><dt>Amount</dt><dd className="tabular-nums">₹{amountOf(order).toLocaleString("en-IN")}<span className="order-preview__sub">{paymentMethodName(order.paymentMethod)}</span></dd></div>
        <div><dt>Assigned to</dt><dd>{onAssign && team
          // Admins assign here without opening the order; staff see the name only.
          ? <CustomSelect compact aria-label={`Assign ${order.orderNumber || "this order"}`} value={order.assignedTo ? String(order.assignedTo._id || order.assignedTo) : ""}
            placeholder="Nobody yet" onChange={(value) => onAssign(order, value)}
            options={team.some((option) => option.value === String(order.assignedTo?._id || order.assignedTo || "")) || !order.assignedTo ? team
              : [{ value: String(order.assignedTo._id || order.assignedTo), label: `${assignee} (no Content access)` }, ...team]} />
          : assignee || <span className="order-preview__muted">Nobody yet</span>}</dd></div>
        <div><dt>Due</dt><dd>{day
          ? <span className={isOverdue(order) ? "order-preview__late" : undefined}>{isOverdue(order) ? "Overdue · " : ""}{dueFormat.format(new Date(`${day}T12:00:00Z`))}</span>
          : <span className="order-preview__muted">No due date</span>}</dd></div>
        {(order.deliveryLink || order.invoice?.url) && <div><dt>Files</dt><dd className="order-preview__files">
          {order.deliveryLink && <a href={order.deliveryLink} target="_blank" rel="noopener noreferrer">Delivery<ExternalLink size={12} aria-hidden="true" /></a>}
          {order.invoice?.url && <a href={order.invoice.url} target="_blank" rel="noopener noreferrer">Invoice<ExternalLink size={12} aria-hidden="true" /></a>}
        </dd></div>}
      </dl>
    </div>
  </SidePanel>;
}
