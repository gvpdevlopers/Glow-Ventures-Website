// Content › Overview insights: what sells, who buys, how long work takes, money still owed
// and who has what on their plate. Pure, so the numbers can be tested without a database.

const DAY_MS = 24 * 60 * 60 * 1000;
const VOID = ["cancelled", "rejected"];
const CLOSED = ["completed", "delivered", "cancelled", "rejected"];
const TOP = 5;

const nameOf = (person) => person?.name || (person?.username ? `@${person.username}` : "");
const idOf = (value) => (value ? String(value._id || value) : "");
const round1 = (n) => Math.round(n * 10) / 10;

/** Splits an order's amount across its services in proportion to each line, so totals still add up. */
function serviceShares(order) {
  const items = (order.items || []).filter((item) => item?.serviceSnapshot?.name || item?.service);
  const amount = Number(order.amount) || 0;
  if (!items.length) {
    const name = order.serviceSnapshot?.name || order.service?.name;
    return name ? [{ name, value: amount }] : [];
  }
  const lines = items.map((item) => Math.max(0, Number(item.amount) || 0));
  const sum = lines.reduce((total, line) => total + line, 0);
  return items.map((item, index) => ({
    name: item.serviceSnapshot?.name || item.service?.name || "Service",
    value: sum ? (amount * lines[index]) / sum : amount / items.length,
  }));
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** The day a due date falls on ("YYYY-MM-DD"); stored at noon UTC, so the UTC date is that day. */
const dueDay = (value) => (value ? new Date(value).toISOString().slice(0, 10) : "");

/**
 * periodOrders: orders placed in the period (client populated with name/username).
 * returningIds: ids of those clients who also ordered before the period.
 * completedOrders: orders whose first move to "completed" falls in the period.
 * openOrders: live orders still being worked on or still unpaid (assignedTo populated).
 */
function buildOrderInsights({ periodOrders = [], returningIds = [], completedOrders = [], openOrders = [], start, today }) {
  const counted = periodOrders.filter((order) => !VOID.includes(order.orderStatus));

  const services = new Map();
  for (const order of counted) {
    for (const share of serviceShares(order)) {
      const entry = services.get(share.name) || { name: share.name, orders: 0, value: 0 };
      entry.orders += 1;
      entry.value += share.value;
      services.set(share.name, entry);
    }
  }
  const topServices = [...services.values()].sort((a, b) => b.value - a.value || b.orders - a.orders).slice(0, TOP)
    .map((entry) => ({ ...entry, value: Math.round(entry.value) }));

  const clients = new Map();
  for (const order of counted) {
    const id = idOf(order.client);
    if (!id) continue;
    const entry = clients.get(id) || { id, name: nameOf(order.client) || "Client", orders: 0, value: 0 };
    entry.orders += 1;
    entry.value += Number(order.amount) || 0;
    clients.set(id, entry);
  }
  const returning = new Set(returningIds.map(String));
  const topClients = [...clients.values()].sort((a, b) => b.value - a.value || b.orders - a.orders).slice(0, TOP)
    .map((entry) => ({ ...entry, value: Math.round(entry.value), returning: returning.has(entry.id) }));

  const durations = [];
  for (const order of completedOrders) {
    const done = (order.statusHistory || []).filter((entry) => entry.newStatus === "completed").map((entry) => new Date(entry.changedAt))
      .filter((date) => !Number.isNaN(date.getTime())).sort((a, b) => a - b)[0];
    if (!done || (start && done < start)) continue;
    const days = (done - new Date(order.createdAt)) / DAY_MS;
    if (days >= 0) durations.push(days);
  }

  const unpaid = openOrders.filter((order) => order.paymentStatus === "pending" && !VOID.includes(order.orderStatus));
  const people = new Map();
  let unassigned = 0;
  for (const order of openOrders) {
    if (CLOSED.includes(order.orderStatus)) continue;
    const id = idOf(order.assignedTo);
    const overdue = Boolean(order.dueDate) && dueDay(order.dueDate) < today;
    if (!id) { unassigned += 1; continue; }
    const entry = people.get(id) || { id, name: nameOf(order.assignedTo) || "Former teammate", open: 0, overdue: 0 };
    entry.open += 1;
    if (overdue) entry.overdue += 1;
    people.set(id, entry);
  }

  return {
    topServices,
    topClients,
    clients: { total: clients.size, returning: [...clients.keys()].filter((id) => returning.has(id)).length },
    turnaround: { completed: durations.length, medianDays: durations.length ? round1(median(durations)) : null },
    unpaid: { orders: unpaid.length, amount: Math.round(unpaid.reduce((total, order) => total + (Number(order.amount) || 0), 0)) },
    workload: { people: [...people.values()].sort((a, b) => b.open - a.open || a.name.localeCompare(b.name)), unassigned },
  };
}

module.exports = { buildOrderInsights, serviceShares };
