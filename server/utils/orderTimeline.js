// Builds one newest-first activity list for an order from the histories it already keeps
// (status, month-end payment, PIN, archive, deliverables) plus its activity trail.
// Pure: the controller loads the order and the people's names.

const STATUS = { pending: "Pending", processing: "Processing", in_progress: "In progress", on_hold: "On hold", completed: "Completed", cancelled: "Cancelled", delivered: "Delivered", rejected: "Rejected" };
const PAYMENT = { pending: "Payment due", processing: "Processing", paid: "Paid", failed: "Failed", collected: "Collected" };
const DELIVERABLE = { pending: "Not started", not_started: "Not started", in_progress: "In progress", completed: "Completed", active: "Active", paused: "Paused" };
const label = (map, value) => map[value] || String(value || "").replace(/_/g, " ").replace(/^\w/, (letter) => letter.toUpperCase());
const LINK_ACTIONS = { added: "added", changed: "changed", removed: "removed" };

const formatDueDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
};

function buildOrderTimeline(order, { includeInternal = true, limit = 200 } = {}) {
  const events = [];
  const add = (at, kind, title, actor, detail) => {
    const when = at ? new Date(at) : null;
    if (when && !Number.isNaN(when.getTime())) events.push({ at: when.toISOString(), kind, title, actor: actor ? String(actor) : null, ...(detail ? { detail } : {}) });
  };

  if (order.placedBy) add(order.createdAt, "created", "Order placed for the client", order.placedBy?._id || order.placedBy);
  else add(order.createdAt, "created", "Order placed", order.client?._id || order.client);

  for (const entry of order.statusHistory || []) {
    add(entry.changedAt, "status", `Status changed to ${label(STATUS, entry.newStatus)}`, entry.changedBy,
      `From ${label(STATUS, entry.previousStatus)}${entry.source === "deliverable" ? ", updated from the deliverables" : ""}`);
  }
  for (const entry of order.monthEndPaymentHistory || []) {
    add(entry.changedAt, "payment", `Payment marked ${label(PAYMENT, entry.to)}`, entry.changedBy, `From ${label(PAYMENT, entry.from)} (month end)`);
  }
  if (order.codPinGeneratedAt) add(order.codPinGeneratedAt, "payment", "Payment PIN generated", null, order.paymentMethod === "cheque" ? "Cheque collection" : "Cash collection");
  if (order.codPinVerifiedAt) add(order.codPinVerifiedAt, "payment", "Client confirmed the payment with the PIN", order.codPinVerifiedBy);
  else if (order.codCollectedAt) add(order.codCollectedAt, "payment", "Payment collected", null);

  for (const entry of order.archiveHistory || []) {
    add(entry.at, "archive", entry.action === "restore" ? "Order restored from the archive" : "Order moved to the archive", entry.actor);
  }
  for (const entry of order.fulfillmentHistory || []) {
    if (entry.review) {
      add(entry.at, "review", entry.review === "approved" ? "Client approved a deliverable" : "Client asked for changes", entry.actor,
        entry.deliverableKey ? `Deliverable ${entry.deliverableKey}` : undefined);
    } else if (entry.fromStatus && entry.toStatus && entry.fromStatus !== entry.toStatus) {
      add(entry.at, "deliverable", `Deliverable ${label(DELIVERABLE, entry.toStatus).toLowerCase()}`, entry.actor,
        `${entry.deliverableKey ? `${entry.deliverableKey}: ` : ""}from ${label(DELIVERABLE, entry.fromStatus).toLowerCase()}`);
    } else if ((entry.changedFields || []).length) {
      add(entry.at, "deliverable", "Deliverable updated", entry.actor,
        `${entry.deliverableKey ? `${entry.deliverableKey}: ` : ""}${entry.changedFields.join(", ")}`);
    }
  }

  for (const entry of order.activity || []) {
    const details = entry.details || {};
    switch (entry.type) {
      case "payment_status":
        add(entry.at, "payment", `Payment marked ${label(PAYMENT, details.to)}`, entry.actor, details.from ? `From ${label(PAYMENT, details.from)}` : undefined);
        break;
      case "delivery_link":
        add(entry.at, "delivery", `Delivery link ${LINK_ACTIONS[details.action] || "updated"}`, entry.actor);
        break;
      case "invoice":
        add(entry.at, "delivery", `Invoice ${LINK_ACTIONS[details.action] || "updated"}`, entry.actor);
        break;
      case "notes":
        if (includeInternal) add(entry.at, "notes", "Admin notes edited", entry.actor);
        break;
      case "assigned":
        add(entry.at, "team", details.toName ? `Assigned to ${details.toName}` : "Assignee removed", entry.actor);
        break;
      case "due_date":
        add(entry.at, "team", details.to ? `Due date set to ${formatDueDate(details.to)}` : "Due date removed", entry.actor,
          details.from ? `Was ${formatDueDate(details.from)}` : undefined);
        break;
      default:
        break;
    }
  }

  return events.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}

module.exports = { buildOrderTimeline, formatDueDate };
