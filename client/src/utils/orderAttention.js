import { assigneeNameOf, dueDayOf, isOverdue } from "./orderListState";
import { changesAsked, deliverablesOf } from "./orderReview";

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
    group("unassigned", "Not assigned", unassigned, `${root}?status=open&assignee=none`,
      (order) => row(order, `Placed ${day(order.createdAt)} · ${STATUS[statusOf(order)]}`, "Assign")),
    group("collect", "Payments to collect", collect, codList,
      (order) => row(order, `${rupees(order.amount)} by ${order.paymentMethod === "cheque" ? "cheque" : "cash"} · Placed ${day(order.createdAt)}`, "Open payment", "payments")),
    group("delivery", "Completed, no delivery link", noDelivery, `${root}?status=completed&delivery=missing`,
      (order) => row(order, `Completed ${day(completedAt(order))}`, "Add delivery", "deliverables")),
  ].filter(Boolean);
}

const ISSUE_ORDER = ["overdue", "changes", "unassigned", "collect", "delivery"];
const changesSince = (order) => deliverablesOf(order).filter((deliverable) => deliverable.review?.status === "changes_requested")
  .map((deliverable) => deliverable.review.at).filter(Boolean).sort()[0] || order?.updatedAt;

/**
 * The admin overview's list: one item per order that needs a step, with every issue it has.
 * Each issue knows when it started (a due date, the client's request, the order date, the day it was
 * completed), so the list can say how long that issue has waited. The first issue (by ISSUE_ORDER)
 * decides the step and where the order sits; ties go to the one waiting longest.
 * item: { id, order, to, issues: [{ kind, label, tone, since }], since, action: { label, to } }
 */
export function attentionItems(orders, { root, now = new Date() }) {
  const link = (order, tab) => `${root}/${idOf(order)}${tab ? `?tab=${tab}` : ""}`;
  const items = [];
  for (const order of orders) {
    const status = statusOf(order);
    const closed = ["cancelled", "rejected"].includes(status);
    const issues = [];
    if (isOverdue(order, now)) issues.push({ kind: "overdue", label: `Overdue, was due ${dueDay(order)}`, tone: "danger", since: `${dueDayOf(order)}T00:00:00`, action: { label: "Open", to: link(order) } });
    if (!closed && changesAsked(order) > 0) issues.push({ kind: "changes", label: changesAsked(order) === 1 ? "Changes asked" : `Changes asked on ${changesAsked(order)}`, tone: "warning", since: changesSince(order), action: { label: "See changes", to: link(order, "deliverables") } });
    if (OPEN.includes(status) && !order.assignedTo) issues.push({ kind: "unassigned", label: "Not assigned", tone: "neutral", since: order.createdAt, action: { label: "Assign", to: link(order) } });
    if (["cod", "cheque"].includes(order.paymentMethod) && !isPaid(order) && !closed) issues.push({ kind: "collect", label: `${order.paymentMethod === "cheque" ? "Cheque" : "COD"} due ${rupees(order.amount)}`, tone: "warning", since: order.createdAt, action: { label: "Open payment", to: link(order, "payments") } });
    if (status === "completed" && !order.deliveryLink) issues.push({ kind: "delivery", label: "No delivery link", tone: "neutral", since: completedAt(order), action: { label: "Add delivery", to: link(order, "deliverables") } });
    if (!issues.length) continue;
    issues.sort((a, b) => ISSUE_ORDER.indexOf(a.kind) - ISSUE_ORDER.indexOf(b.kind));
    items.push({
      id: String(idOf(order)), order, to: link(order), owner: assigneeNameOf(order) || "",
      issues: issues.map((issue) => ({ kind: issue.kind, label: issue.label, tone: issue.tone, since: issue.since })),
      since: issues[0].since || order.createdAt, action: issues[0].action, rank: ISSUE_ORDER.indexOf(issues[0].kind),
    });
  }
  return items.sort((a, b) => a.rank - b.rank || new Date(a.since || 0) - new Date(b.since || 0));
}
