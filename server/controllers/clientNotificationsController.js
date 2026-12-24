const Order = require("../models/Order");
const { buildOrderTimeline } = require("../utils/orderTimeline");

// What a client hears about in the bell: changes the team made to their own orders.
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

const getMyOrderNotifications = async (req, res) => {
  try {
    const since = new Date(Date.now() - WINDOW_DAYS * 24 * 60 * 60 * 1000);
    const orders = await Order.find({ client: req.user._id, updatedAt: { $gte: since } })
      .sort({ updatedAt: -1 }).limit(40).select(FIELDS).lean();
    res.set("Cache-Control", "no-store");
    return res.json({ success: true, items: clientNotificationItems(orders, req.user._id, { since }) });
  } catch (error) {
    console.error("Client notifications error:", error);
    return res.status(500).json({ success: false, message: "Unable to load notifications." });
  }
};

module.exports = { getMyOrderNotifications, clientNotificationItems };
