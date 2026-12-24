const mongoose = require("mongoose");
const Order = require("../models/Order");
const OrderMessage = require("../models/OrderMessage");
const { validDeliveryUrl } = require("../utils/serviceDeliverables");

// Messages between a client and the team on one order. The client routes reach only the
// signed-in person's own orders; the team routes sit behind orderStaff and reach every
// order. Files travel as links.

const MAX_LINKS = 5;
const MAX_BODY = 4000;
const SHOWN = 200;
const PER_HOUR = 60;
const PER_ORDER = 1000;
const TEAM_NAME = "Glow Ventures team";

function validateMessage(body) {
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some((key) => !["body", "links"].includes(key))) return "Write a message or add a link.";
  const text = body.body === undefined ? "" : body.body;
  if (typeof text !== "string" || text.length > MAX_BODY) return `Messages can be up to ${MAX_BODY.toLocaleString("en-IN")} characters.`;
  const links = body.links === undefined ? [] : body.links;
  if (!Array.isArray(links) || links.length > MAX_LINKS) return `Add up to ${MAX_LINKS} links to one message.`;
  const seen = new Set();
  for (const link of links) {
    if (!link || typeof link !== "object" || Array.isArray(link) || Object.keys(link).some((key) => !["url", "label"].includes(key)) ||
        typeof link.url !== "string" || !validDeliveryUrl(link.url.trim()) ||
        (link.label !== undefined && (typeof link.label !== "string" || link.label.length > 120))) {
      return "Use a full link starting with https:// and a name of at most 120 characters.";
    }
    const url = new URL(link.url.trim()).href;
    if (seen.has(url)) return "Remove the duplicate link.";
    seen.add(url);
  }
  if (!text.trim() && !links.length) return "Write a message or add a link.";
  return null;
}

const authorName = (user) => user?.name || user?.username || "Team member";

// Clients see "Glow Ventures team" for every team message: who works on an order is
// internal, as it is everywhere else on the client side.
function toView(message, viewer, team) {
  const mine = String(message.author?._id || message.author) === String(viewer._id);
  return {
    id: String(message._id),
    body: message.body || "",
    links: (message.links || []).map((link) => ({ label: link.label || "", url: link.url })),
    fromTeam: Boolean(message.fromTeam),
    mine,
    author: mine ? "You" : message.fromTeam
      ? (team ? authorName(message.author) : TEAM_NAME)
      : authorName(message.author),
    at: message.createdAt,
  };
}

function findOrder(req, team) {
  if (!mongoose.isValidObjectId(req.params.id)) return null;
  return Order.findOne(team ? { _id: req.params.id } : { _id: req.params.id, client: req.user._id })
    .select("_id client orderNumber").lean();
}

const listOrderMessages = (team) => async (req, res) => {
  try {
    const order = await findOrder(req, team);
    if (!order) return res.status(404).json({ success: false, message: "Order not found." });
    const messages = await OrderMessage.find({ order: order._id })
      .sort({ createdAt: -1, _id: -1 }).limit(SHOWN)
      .populate("author", "name username").lean();
    res.set("Cache-Control", "no-store");
    return res.json({ success: true, messages: messages.reverse().map((message) => toView(message, req.user, team)) });
  } catch (error) {
    console.error("List order messages error:", error);
    return res.status(500).json({ success: false, message: "Unable to load the messages." });
  }
};

const postOrderMessage = (team) => async (req, res) => {
  const error = validateMessage(req.body);
  if (error) return res.status(400).json({ success: false, message: error });
  try {
    const order = await findOrder(req, team);
    if (!order) return res.status(404).json({ success: false, message: "Order not found." });
    const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const [recent, total] = await Promise.all([
      OrderMessage.countDocuments({ author: req.user._id, createdAt: { $gte: hourAgo } }),
      OrderMessage.countDocuments({ order: order._id }),
    ]);
    if (recent >= PER_HOUR) return res.status(429).json({ success: false, message: "You've sent a lot of messages in the last hour. Please wait a little before sending more." });
    if (total >= PER_ORDER) return res.status(409).json({ success: false, message: "This order has reached its message limit. Please contact us directly." });
    const message = await OrderMessage.create({
      order: order._id,
      client: order.client,
      author: req.user._id,
      fromTeam: team,
      body: (req.body.body || "").trim(),
      links: (req.body.links || []).map((link) => ({ label: (link.label || "").trim(), url: link.url.trim() })),
    });
    return res.status(201).json({ success: true, message: "Message sent.", item: toView({ ...message.toObject(), author: req.user }, req.user, team) });
  } catch (error) {
    console.error("Post order message error:", error);
    return res.status(error.name === "ValidationError" ? 400 : 500).json({ success: false, message: "Unable to send the message." });
  }
};

module.exports = {
  listMyOrderMessages: listOrderMessages(false),
  postMyOrderMessage: postOrderMessage(false),
  listTeamOrderMessages: listOrderMessages(true),
  postTeamOrderMessage: postOrderMessage(true),
  validateMessage, toView, TEAM_NAME,
};
