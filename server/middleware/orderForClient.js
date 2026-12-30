const mongoose = require("mongoose");
const User = require("../models/User");

// An admin can place an order for a client. The new order screen then sends `X-Order-For: <client id>`
// on the few requests a checkout makes (services, packages, prices, coupons, the order itself), and
// they run as that client: the client's service access, coupons, credit and month-end terms apply,
// and the order is theirs. req.orderPlacedBy keeps the admin, so the order records who placed it.
// Without the header, or for anyone but an admin, nothing changes.
const HEADER = "x-order-for";

const orderForClient = async (req, res, next) => {
  const clientId = req.get(HEADER);
  if (!clientId) return next();
  if (req.user?.role !== "admin") {
    return res.status(403).json({ success: false, message: "Only an admin can place an order for a client." });
  }
  if (!mongoose.isValidObjectId(clientId)) {
    return res.status(400).json({ success: false, message: "Invalid client." });
  }
  try {
    const client = await User.findById(clientId).select("_id name role isActive allowMonthEndPayment serviceAccess").lean();
    if (!client || client.role !== "client" || !client.isActive) {
      return res.status(404).json({ success: false, message: "That client account isn't available." });
    }
    req.orderPlacedBy = { _id: req.user._id, name: req.user.name };
    req.user = {
      _id: client._id,
      userId: String(client._id),
      name: client.name,
      role: "client",
      isOwner: false,
      isActive: true,
      serviceAccess: client.serviceAccess,
      allowMonthEndPayment: client.allowMonthEndPayment === true,
    };
    return next();
  } catch (error) {
    console.error("Order for client error:", error.message);
    return res.status(500).json({ success: false, message: "Unable to load the client." });
  }
};

module.exports = orderForClient;
