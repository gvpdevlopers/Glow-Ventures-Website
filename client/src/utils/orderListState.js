// Filters, quick views, sorting and export columns for the admin and staff order lists.
// Pure functions, so the page stays about layout.

export const DEFAULT_FILTERS = { q: "", status: "all", payment: "all", range: "any", from: "", to: "", delivery: "all", assignee: "all", due: "all", sort: "newest" };

export const STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "processing", label: "Processing" },
  { value: "in_progress", label: "In progress" },
  { value: "on_hold", label: "On hold" },
  { value: "completed", label: "Completed" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
  { value: "rejected", label: "Rejected" },
];

// "Open" filters to every state that still needs work, so counts such as "not assigned" on Home and
// the overview open the same orders. It is a filter only, never a status an order can be set to.
export const OPEN_STATUSES = ["pending", "processing", "confirmed", "in_progress", "on_hold"];
export const STATUS_FILTER_OPTIONS = [{ value: "open", label: "Open (not finished)" }, ...STATUS_OPTIONS];

export const PAYMENT_OPTIONS = [
  { value: "pending", label: "Payment due" },
  { value: "paid", label: "Paid" },
  { value: "collected", label: "Collected" },
  { value: "failed", label: "Failed" },
  { value: "refunded", label: "Refunded" },
];

export const RANGE_OPTIONS = [
  { value: "any", label: "Any time" },
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "month", label: "This month" },
  { value: "custom", label: "Custom dates" },
];

export const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "due", label: "Due date, soonest first" },
  { value: "amount_desc", label: "Amount: high to low" },
  { value: "amount_asc", label: "Amount: low to high" },
  { value: "client", label: "Client: A to Z" },
];

// One click to the lists people check most. A view is "on" when the filters match it exactly.
export const QUICK_VIEWS = [
  { key: "all", label: "All orders", filters: {} },
  { key: "due", label: "Payment due", filters: { payment: "pending" } },
  { key: "in_progress", label: "In progress", filters: { status: "in_progress" } },
  { key: "on_hold", label: "On hold", filters: { status: "on_hold" } },
  { key: "no_delivery", label: "Completed, no delivery link", filters: { status: "completed", delivery: "missing" } },
  { key: "overdue", label: "Overdue", filters: { due: "overdue" } },
  { key: "mine", label: "Assigned to me", filters: { assignee: "me" }, staffOnly: true },
  { key: "week", label: "Last 7 days", filters: { range: "7d" } },
];

const FILTER_KEYS = ["status", "payment", "range", "from", "to", "delivery", "assignee", "due"];

export const viewFilters = (view) => ({ ...DEFAULT_FILTERS, ...view.filters });
export const isViewActive = (view, filters) =>
  !filters.q.trim() && FILTER_KEYS.every((key) => (filters[key] || DEFAULT_FILTERS[key]) === viewFilters(view)[key]);

export const hasActiveFilters = (filters) =>
  Boolean(filters.q.trim()) || FILTER_KEYS.some((key) => filters[key] !== DEFAULT_FILTERS[key]);

/** Filters from the address bar, so a filtered list can be bookmarked or shared with the team. */
export function filtersFromParams(params) {
  const pick = (key, allowed) => {
    const value = params.get(key);
    return value && (!allowed || allowed.includes(value)) ? value : DEFAULT_FILTERS[key];
  };
  const isoDate = (key) => (/^\d{4}-\d{2}-\d{2}$/.test(params.get(key) || "") ? params.get(key) : "");
  return {
    q: params.get("q") || "",
    status: pick("status", STATUS_FILTER_OPTIONS.map((option) => option.value)),
    payment: pick("payment", PAYMENT_OPTIONS.map((option) => option.value)),
    range: pick("range", RANGE_OPTIONS.map((option) => option.value)),
    from: isoDate("from"),
    to: isoDate("to"),
    delivery: pick("delivery", ["missing"]),
    assignee: pick("assignee", ["me", "none"]),
    due: pick("due", ["overdue"]),
    sort: pick("sort", SORT_OPTIONS.map((option) => option.value)),
  };
}

export function filtersToParams(filters) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    const text = String(value || "").trim();
    if (text && text !== DEFAULT_FILTERS[key]) params.set(key, text);
  });
  if (filters.range !== "custom") { params.delete("from"); params.delete("to"); }
  return params;
}

/** A short name for the current filters, offered when saving them as a view. */
export function suggestViewName(filters) {
  const label = (options, value) => options.find((option) => option.value === value)?.label;
  const parts = [
    filters.q.trim() && `"${filters.q.trim()}"`,
    filters.status !== "all" && label(STATUS_FILTER_OPTIONS, filters.status),
    filters.payment !== "all" && label(PAYMENT_OPTIONS, filters.payment),
    filters.delivery === "missing" && "No delivery link",
    filters.assignee === "me" && "Mine",
    filters.assignee === "none" && "Not assigned",
    filters.due === "overdue" && "Overdue",
    filters.range === "custom" ? [filters.from, filters.to].filter(Boolean).join(" to ") : filters.range !== "any" && label(RANGE_OPTIONS, filters.range),
  ].filter(Boolean);
  const name = parts.join(", ") || label(SORT_OPTIONS, filters.sort) || "My view";
  return name.length > 40 ? `${name.slice(0, 39)}…` : name;
}

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const parseIso = (iso) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
};

/** The [start, end) window a range covers, in the browser's local time. */
export function rangeWindow(filters, now = new Date()) {
  const today = startOfDay(now);
  const day = 86400000;
  switch (filters.range) {
    case "today": return [today, new Date(today.getTime() + day)];
    case "7d": return [new Date(today.getTime() - 6 * day), new Date(today.getTime() + day)];
    case "30d": return [new Date(today.getTime() - 29 * day), new Date(today.getTime() + day)];
    case "month": return [new Date(today.getFullYear(), today.getMonth(), 1), new Date(today.getFullYear(), today.getMonth() + 1, 1)];
    case "custom": {
      const from = parseIso(filters.from);
      const to = parseIso(filters.to);
      return [from, to ? new Date(to.getTime() + day) : null];
    }
    default: return [null, null];
  }
}

export const clientNameOf = (order) =>
  order?.client?.name || order?.client?.username || order?.client?.fullName || order?.client?.email || "Unknown client";
export const serviceNameOf = (order) => order?.serviceSnapshot?.name || order?.service?.name || "Service";
export const amountOf = (order) => Number(order?.amount ?? order?.totalAmount ?? order?.pricing?.total ?? 0);

const CLOSED = ["completed", "cancelled", "delivered", "rejected"];
const pad = (value) => String(value).padStart(2, "0");
const localIso = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
/** The chosen due day ("YYYY-MM-DD"). Stored at noon UTC, so the UTC date is that day. */
export const dueDayOf = (order) => (order?.dueDate ? new Date(order.dueDate).toISOString().slice(0, 10) : "");
export const isOverdue = (order, now = new Date()) => Boolean(dueDayOf(order)) && !CLOSED.includes(order?.orderStatus) && dueDayOf(order) < localIso(now);
export const assigneeNameOf = (order) => (order?.assignedTo ? order.assignedTo.name || (order.assignedTo.username ? `@${order.assignedTo.username}` : "") : "");
const assigneeIdOf = (order) => (order?.assignedTo ? String(order.assignedTo._id || order.assignedTo) : "");

const matchesSearch = (order, search) => {
  if (!search) return true;
  const paymentMethod = String(order?.paymentMethod || "").toLowerCase();
  return [
    order?.orderNumber, clientNameOf(order), order?.client?.email, serviceNameOf(order),
    order?.serviceSnapshot?.slug || order?.service?.slug, paymentMethod, order?.chequeType, order?.paymentStatus, assigneeNameOf(order),
  ].some((value) => String(value || "").toLowerCase().includes(search)) ||
    (paymentMethod === "month_end" && "pay on month-end".includes(search));
};

const comparators = {
  newest: (a, b) => new Date(b?.createdAt || 0) - new Date(a?.createdAt || 0),
  oldest: (a, b) => new Date(a?.createdAt || 0) - new Date(b?.createdAt || 0),
  // Orders with a due day first, soonest (so overdue) at the top; the rest after, newest first.
  due: (a, b) => {
    const da = dueDayOf(a), db = dueDayOf(b);
    if (da && db) return da.localeCompare(db);
    if (da || db) return da ? -1 : 1;
    return new Date(b?.createdAt || 0) - new Date(a?.createdAt || 0);
  },
  amount_desc: (a, b) => amountOf(b) - amountOf(a),
  amount_asc: (a, b) => amountOf(a) - amountOf(b),
  client: (a, b) => clientNameOf(a).localeCompare(clientNameOf(b), "en", { sensitivity: "base" }),
};

export function applyOrderFilters(orders, filters, now = new Date(), { userId } = {}) {
  const search = filters.q.trim().toLowerCase();
  const [start, end] = rangeWindow(filters, now);
  return orders.filter((order) => {
    if (filters.status === "open" ? !OPEN_STATUSES.includes(order?.orderStatus || "pending") : filters.status !== "all" && order?.orderStatus !== filters.status) return false;
    if (filters.payment !== "all" && order?.paymentStatus !== filters.payment) return false;
    if (filters.delivery === "missing" && order?.deliveryLink) return false;
    if (filters.assignee === "me" && (!userId || assigneeIdOf(order) !== String(userId))) return false;
    if (filters.assignee === "none" && assigneeIdOf(order)) return false;
    if (filters.due === "overdue" && !isOverdue(order, now)) return false;
    if (start || end) {
      const placed = new Date(order?.createdAt || 0);
      if ((start && placed < start) || (end && placed >= end)) return false;
    }
    return matchesSearch(order, search);
  }).sort(comparators[filters.sort] || comparators.newest);
}

const PAYMENT_METHODS = { month_end: "Pay on Month-End", cod: "COD", online: "Online", cheque: "Cheque" };
const titleCase = (value) => String(value || "").replace(/_/g, " ").replace(/^\s*\w/, (letter) => letter.toUpperCase());
export const paymentMethodName = (method) => PAYMENT_METHODS[method] || (method ? titleCase(method) : "—");

const exportDate = (value) => {
  const date = new Date(value || "");
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

export const ORDER_EXPORT_COLUMNS = [
  { label: "Order", value: (order) => order.orderNumber || order._id },
  { label: "Placed", value: (order) => exportDate(order.createdAt) },
  { label: "Client", value: clientNameOf },
  { label: "Client email", value: (order) => order.client?.email || "" },
  { label: "Service", value: serviceNameOf },
  { label: "Amount (INR)", value: amountOf },
  { label: "Payment method", value: (order) => paymentMethodName(order.paymentMethod) },
  { label: "Payment status", value: (order) => (order.paymentStatus === "pending" ? "Payment due" : titleCase(order.paymentStatus)) },
  { label: "Order status", value: (order) => titleCase(order.orderStatus) },
  { label: "Assigned to", value: assigneeNameOf },
  { label: "Due date", value: (order) => dueDayOf(order) },
  { label: "Delivery link", value: (order) => order.deliveryLink || "" },
  { label: "Invoice link", value: (order) => order.invoice?.url || "" },
];

export const exportFileName = (prefix = "orders", now = new Date()) =>
  `${prefix}-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}.csv`;
