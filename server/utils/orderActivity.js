const Order = require("../models/Order");

// Keeps the newest entries only, so an order document can't grow without limit.
const ACTIVITY_LIMIT = 300;

/**
 * Appends one entry to an order's activity trail. It is a record, not part of the change:
 * if writing it fails, the change the person made still stands and the error is only logged.
 */
async function recordOrderActivity(orderId, actorId, type, details) {
  try {
    await Order.updateOne({ _id: orderId }, {
      $push: { activity: { $each: [{ type, actor: actorId || null, at: new Date(), ...(details ? { details } : {}) }], $slice: -ACTIVITY_LIMIT } },
    }, { timestamps: false });
  } catch (error) {
    console.error("Record order activity error:", error);
  }
}

module.exports = { ACTIVITY_LIMIT, recordOrderActivity };
