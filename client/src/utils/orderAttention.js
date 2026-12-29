import { assigneeNameOf, dueDayOf, isOverdue } from "./orderListState";
import { changesAsked } from "./orderReview";

// What needs someone on the order side, for the admin overview and the managers' staff home.
// Each group lists its first few orders with who has it, the date that matters and one step.

const SHOWN = 3;
const OPEN = ["pending", "processing", "confirmed", "in_progress", "on_hold"];
const STATUS = { pending: "Pending", processing: "Confirmed", confirmed: "Confirmed", in_progress: "In progress", on_hold: "On hold", completed: "Completed" };
const statusOf = (order) => String(order?.orderStatus || "pending").toLowerCase();
const isPaid = (order) => ["paid", "collected"].includes(String(order?.paymentStatus || "").toLowerCase());
const idOf = (order) => order?._id || order?.id;
const day = (value) => (value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "");
const dueDay = (order) => new Date(`${dueDayOf(order)}T12:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const rupees = (value) => `₹${Math.round(Number(value) || 0).toLocaleString("en-IN")}`;
const clientOf = (order) => order?.client?.name || order?.client?.username || "Client";
const completedAt = (order) => (order?.statusHistory || []).filter((entry) => entry.newStatus === "completed").at(-1)?.changedAt || order?.updatedAt;

/**
 * @param orders  the orders loaded for the page
 * @param root    "/admin/orders" or "/staff/orders"
 * @param userId  the signed-in person, for "Assigned to you" (left out when not given)
 * @param codList where "See all" goes for payments to collect
 */
export function attentionGroups(orders, { root, userId, codList }) {
  const row = (order, detail, action, tab) => ({
    id: String(idOf(order)), to: `${root}/${idOf(order)}`, order,
    title: `${order.orderNumber || "Order"} · ${clientOf(order)}`, detail,
    owner: assigneeNameOf(order) || "Not assigned",
    action: { label: action, to: `${root}/${idOf(order)}${tab ? `?tab=${tab}` : ""}` },
  });
  const group = (key, title, list, to, make) => ({ key, title, count: list.length, to, rows: list.slice(0, SHOWN).map((order) => ({ ...make(order), kind: key })) });
  const now = new Date();
  const byDue = (a, b) => dueDayOf(a || {}).localeCompare(dueDayOf(b || {})) || new Date(a.createdAt) - new Date(b.createdAt);
  const oldest = (a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0);

  const mine = userId ? orders.filter((order) => OPEN.includes(statusOf(order)) && String(order.assignedTo?._id || order.assignedTo || "") === String(userId))
    .sort((a, b) => (dueDayOf(a) ? 0 : 1) - (dueDayOf(b) ? 0 : 1) || byDue(a, b)) : [];
  const overdue = orders.filter((order) => isOverdue(order, now)).sort(byDue);
  const changes = orders.filter((order) => !["cancelled", "rejected"].includes(statusOf(order)) && changesAsked(order) > 0).sort(oldest);
  const unassigned = orders.filter((order) => OPEN.includes(statusOf(order)) && !order.assignedTo).sort(oldest);
  const collect = orders.filter((order) => ["cod", "cheque"].includes(order.paymentMethod) && !isPaid(order) && !["cancelled", "rejected"].includes(statusOf(order))).sort(oldest);
  const noDelivery = orders.filter((order) => statusOf(order) === "completed" && !order.deliveryLink).sort((a, b) => new Date(completedAt(a) || 0) - new Date(completedAt(b) || 0));

  return [
    userId && group("mine", "Assigned to you", mine, `${root}?assignee=me`,
      (order) => row(order, [dueDayOf(order) ? (isOverdue(order, now) ? `Was due ${dueDay(order)}` : `Due ${dueDay(order)}`) : "No due date", STATUS[statusOf(order)]].join(" · "), "Open")),
    group("overdue", "Overdue", overdue, `${root}?due=overdue`,
      (order) => row(order, `Was due ${dueDay(order)} · ${STATUS[statusOf(order)] || "Open"}`, "Open")),
    group("changes", "Changes asked by the client", changes, root,
      (order) => row(order, `${changesAsked(order) === 1 ? "1 delivery" : `${changesAsked(order)} deliveries`} sent back`, "See changes", "deliverables")),
    group("unassigned", "Not assigned", unassigned, `${root}?assignee=none`,
      (order) => row(order, `Placed ${day(order.createdAt)} · ${STATUS[statusOf(order)]}`, "Assign")),
    group("collect", "Payments to collect", collect, codList,
      (order) => row(order, `${rupees(order.amount)} by ${order.paymentMethod === "cheque" ? "cheque" : "cash"} · Placed ${day(order.createdAt)}`, "Open payment", "payments")),
    group("delivery", "Completed, no delivery link", noDelivery, `${root}?status=completed&delivery=missing`,
      (order) => row(order, `Completed ${day(completedAt(order))}`, "Add delivery", "deliverables")),
  ].filter(Boolean);
}
