const Order = require("../models/Order");
const OrderMessage = require("../models/OrderMessage");
const { buildOrderTimeline } = require("../utils/orderTimeline");

// What a client hears about in the bell: changes the team made to their own orders, and
// the team's replies in each order's messages.
// Built from the order histories, so nothing extra is stored. Internal items (admin notes,
// who is assigned, due dates, archiving) never reach this list.

const WINDOW_DAYS = 30;
const LIMIT = 25;
const CLIENT_KINDS = new Set(["status", "payment", "delivery", "deliverable"]);
const FIELDS = "orderNumber client createdAt updatedAt paymentMethod statusHistory monthEndPaymentHistory " +
  "codPinGeneratedAt codPinVerifiedAt codPinVerifiedBy codCollectedAt +fulfillmentHistory +activity";

/** Pure: the client-facing events of some orders, newest first. Exported for tests. */
function clientNotificationItems(orders, clientId, { since, limit = LIMIT } = {}) {
  const me = String(clientId);
  const items = [];
  for (const order of orders) {
    for (const event of buildOrderTimeline(order, { includeInternal: false })) {
      if (!CLIENT_KINDS.has(event.kind)) continue;
      if (event.actor && event.actor === me) continue; // their own actions, such as confirming a PIN
      if (/ removed$/.test(event.title)) continue; // a link taken away is not news worth a ping
      if (since && new Date(event.at) < since) continue;
      items.push({
        id: `order:${order._id}:${event.kind}:${event.at}`,
        module: "content",
        kind: event.kind,
        title: event.title,
        detail: order.orderNumber ? `Order ${order.orderNumber}` : "Your order",
        at: event.at,
        to: `/dashboard/orders/${order._id}`,
      });
    }
  }
  return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}

const snippet = (message) => {
  const text = String(message.body || "").replace(/\s+/g, " ").trim();
  if (!text) return message.links?.length === 1 ? "Shared a link" : `Shared ${message.links?.length || 0} links`;
  return text.length > 80 ? `${text.slice(0, 79)}…` : text;
};

/** Pure: one bell item per message. `orderNumbers` maps order id to its number. */
function messageNotificationItems(messages, orderNumbers, { title, to }) {
  return messages.map((message) => {
    const orderId = String(message.order);
    const number = orderNumbers.get(orderId);
    return {
      id: `message:${message._id}`,
      module: "content",
      kind: "message",
      title: typeof title === "function" ? title(message) : title,
      detail: `${number ? `Order ${number}` : "Your order"} · ${snippet(message)}`,
      at: new Date(message.createdAt).toISOString(),
      to: to(orderId),
    };
  });
}

const getMyOrderNotifications = async (req, res) => {
  try {
    const since = new Date(Date.now() - WINDOW_DAYS * 24 * 60 * 60 * 1000);
    const [orders, messages] = await Promise.all([
      Order.find({ client: req.user._id, updatedAt: { $gte: since } }).sort({ updatedAt: -1 }).limit(40).select(FIELDS).lean(),
      OrderMessage.find({ client: req.user._id, fromTeam: true, createdAt: { $gte: since } })
        .sort({ createdAt: -1 }).limit(LIMIT).select("order body links createdAt").lean(),
    ]);
    const missing = [...new Set(messages.map((message) => String(message.order)))]
      .filter((id) => !orders.some((order) => String(order._id) === id));
    const extra = missing.length ? await Order.find({ _id: { $in: missing }, client: req.user._id }).select("orderNumber").lean() : [];
    const numbers = new Map([...orders, ...extra].map((order) => [String(order._id), order.orderNumber]));
    const items = [
      ...clientNotificationItems(orders, req.user._id, { since }),
      ...messageNotificationItems(messages, numbers, { title: "New message from the team", to: (id) => `/dashboard/orders/${id}#messages` }),
    ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, LIMIT);
    res.set("Cache-Control", "no-store");
    return res.json({ success: true, items });
  } catch (error) {
    console.error("Client notifications error:", error);
    return res.status(500).json({ success: false, message: "Unable to load notifications." });
  }
};

module.exports = { getMyOrderNotifications, clientNotificationItems, messageNotificationItems };
