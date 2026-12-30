const mongoose = require("mongoose");
const Order = require("../models/Order");
const User = require("../models/User");
const { hasModuleAccess } = require("../utils/moduleAccess");
const { recordOrderActivity } = require("../utils/orderActivity");
const { buildOrderTimeline } = require("../utils/orderTimeline");

// The team side of an order: its activity list, who is working on it and when it is due.
// Clients never reach these: the routes sit behind adminOnly or orderStaff.

const TIMELINE_FIELDS = "createdAt client placedBy orderNumber paymentMethod statusHistory monthEndPaymentHistory " +
  "codPinGeneratedAt codPinVerifiedAt codPinVerifiedBy codCollectedAt +archiveHistory +fulfillmentHistory +activity";

const isStaff = (user) => ["admin", "employee"].includes(user?.role);
const personName = (person) => person?.name || (person?.username ? `@${person.username}` : "Someone");

const getOrderActivity = async (req, res) => {
  if (!isStaff(req.user)) return res.status(403).json({ success: false, message: "Order management access required." });
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid order ID." });
  try {
    const order = await Order.findById(req.params.id).select(TIMELINE_FIELDS).lean();
    if (!order) return res.status(404).json({ success: false, message: "Order not found." });
    // Staff can't read admin notes, so they don't see when the notes changed either.
    const events = buildOrderTimeline(order, { includeInternal: req.user.role === "admin" });
    const ids = [...new Set(events.map((event) => event.actor).filter((id) => id && mongoose.isValidObjectId(id)))];
    const people = ids.length ? await User.find({ _id: { $in: ids } }).select("name username role").lean() : [];
    const names = new Map(people.map((person) => [String(person._id), personName(person)]));
    return res.json({
      success: true,
      events: events.map(({ actor, ...event }) => ({ ...event, actorName: actor ? names.get(actor) || "Former user" : null })),
    });
  } catch (error) {
    console.error("Get order activity error:", error);
    return res.status(500).json({ success: false, message: "Unable to load the order activity." });
  }
};

// Team members an order can be assigned to: active staff who can open Content.
const findAssignableStaff = async () => {
  const staff = await User.find({ role: "employee", isActive: true }).select("_id name username role modules isOwner").sort({ name: 1, username: 1 }).lean();
  return staff.filter((person) => hasModuleAccess(person, "content", "view")).map(({ _id, name, username }) => ({ _id, name, username }));
};

const getAssignableStaff = async (req, res) => {
  if (req.user?.role !== "admin") return res.status(403).json({ success: false, message: "Admin access required." });
  try {
    return res.json({ success: true, staff: await findAssignableStaff() });
  } catch (error) {
    console.error("Get assignable staff error:", error);
    return res.status(500).json({ success: false, message: "Unable to load the team." });
  }
};

/** "YYYY-MM-DD" → that calendar day at noon UTC, so it reads as the same day in any Indian time zone. */
const parseDueDate = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
  if (!match) return undefined;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12));
  return date.getUTCDate() === Number(match[3]) ? date : undefined;
};
const sameDay = (a, b) => (a ? new Date(a).toISOString().slice(0, 10) : "") === (b ? new Date(b).toISOString().slice(0, 10) : "");

const updateOrderAssignment = async (req, res) => {
  if (req.user?.role !== "admin") return res.status(403).json({ success: false, message: "Admin access required." });
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid order ID." });
  const body = req.body || {};
  const hasAssignee = Object.hasOwn(body, "assignedTo");
  const hasDueDate = Object.hasOwn(body, "dueDate");
  if (!hasAssignee && !hasDueDate) return res.status(400).json({ success: false, message: "Nothing to update." });

  let assignee = null;
  if (hasAssignee && body.assignedTo) {
    if (!mongoose.isValidObjectId(body.assignedTo)) return res.status(400).json({ success: false, message: "Choose a team member from the list." });
    assignee = (await findAssignableStaff()).find((person) => String(person._id) === String(body.assignedTo));
    if (!assignee) return res.status(400).json({ success: false, message: "That person can't be assigned. They need an active staff account with Content access." });
  }
  let dueDate = null;
  if (hasDueDate && body.dueDate) {
    dueDate = parseDueDate(body.dueDate);
    if (!dueDate) return res.status(400).json({ success: false, message: "Due date must be a date like 2026-12-31." });
  }

  try {
    const order = await Order.findById(req.params.id).select("assignedTo dueDate").lean();
    if (!order) return res.status(404).json({ success: false, message: "Order not found." });
    const set = {};
    const assigneeChanged = hasAssignee && String(order.assignedTo || "") !== String(assignee?._id || "");
    const dueChanged = hasDueDate && !sameDay(order.dueDate, dueDate);
    if (assigneeChanged) set.assignedTo = assignee?._id || null;
    if (dueChanged) set.dueDate = dueDate;
    if (Object.keys(set).length) {
      const result = await Order.updateOne({ _id: order._id, assignedTo: order.assignedTo ?? null, dueDate: order.dueDate ?? null }, { $set: set });
      if (result.matchedCount !== 1) return res.status(409).json({ success: false, message: "Someone else changed this order. Refresh and try again." });
      if (assigneeChanged) await recordOrderActivity(order._id, req.user._id, "assigned", { to: assignee?._id || null, toName: assignee ? personName(assignee) : null });
      if (dueChanged) await recordOrderActivity(order._id, req.user._id, "due_date", { from: order.dueDate || null, to: dueDate });
    }
    const saved = await Order.findById(order._id).select("assignedTo dueDate").populate("assignedTo", "name username").lean();
    return res.json({ success: true, message: Object.keys(set).length ? "Assignment saved." : "No changes to save.", order: { _id: saved._id, assignedTo: saved.assignedTo || null, dueDate: saved.dueDate || null } });
  } catch (error) {
    console.error("Update order assignment error:", error);
    return res.status(500).json({ success: false, message: "Unable to save the assignment." });
  }
};

module.exports = { getOrderActivity, getAssignableStaff, updateOrderAssignment, parseDueDate };
