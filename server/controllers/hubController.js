const fs = require("fs/promises");
const mongoose = require("mongoose");
const User = require("../models/User");
const ActivityLog = require("../models/ActivityLog");
const Order = require("../models/Order");
const Service = require("../models/Service");
const ContactSubmission = require("../models/ContactSubmission");
const OrderMessage = require("../models/OrderMessage");
const { messageNotificationItems } = require("./clientNotificationsController");
const { MODULES } = require("../modules/registry");
const { describeModules, effectiveModules, hasModuleAccess } = require("../utils/moduleAccess");
const { canManageAdmins } = require("../utils/ownerRules");
const { ACTIONS } = require("../utils/activity");
const { buildOrderInsights } = require("../utils/orderInsights");
const { ownsDatabase, getDatabaseUsage } = require("../db/connections");
const { hasEncryptionKey } = require("../modules/ctr/utils/secretFields");
const { officeDayStart } = require("../utils/officeDay");

// GET /api/hub/modules — the modules the signed-in person can open.
const getMyModules = (req, res) => res.json({
  success: true,
  isOwner: req.user.isOwner === true,
  modules: describeModules(req.user),
});

// Modules that cannot fall back to the core database: without their own setting they stay offline.
const NEEDS_OWN_DATABASE = new Set(["ranking", "relay", "ctr", "hr", "tasks"]);

// GET /api/hub/modules/:key/status — whether a module is set up on this server, so the hub can
// show one "not set up" screen instead of each page failing on its own. Settings are named only
// to admins.
const getModuleStatus = (req, res) => {
  const module = MODULES.find((entry) => entry.key === req.params.key);
  if (!module || !hasModuleAccess(req.user, module.key)) return res.status(404).json({ success: false, message: "Module not found." });
  const missing = [];
  if (NEEDS_OWN_DATABASE.has(module.key) && !ownsDatabase(module.key)) missing.push(module.dbEnv);
  if (module.key === "ctr" && !hasEncryptionKey()) missing.push("CTR_ENCRYPTION_KEY");
  return res.json({ success: true, key: module.key, ready: missing.length === 0, missing: req.user.role === "admin" ? missing : [] });
};

// The nightly backup script (deploy/hub/backup-databases.sh) writes this file. Its absence and an
// unreadable file are told apart, so the page never shows "not set up" for a broken status file.
const readBackupStatus = async () => {
  const file = process.env.BACKUP_STATUS_FILE || "/var/lib/glow-hub/backup-status.json";
  try {
    const status = JSON.parse(await fs.readFile(file, "utf8"));
    return status && typeof status === "object" ? { ...status, state: "recorded" } : { state: "unreadable" };
  } catch (error) {
    return { state: error?.code === "ENOENT" ? "missing" : "unreadable" };
  }
};

// GET /api/hub/admin/modules — every module with its people, storage and last backup.
const getModuleOverview = async (req, res) => {
  try {
    const staff = await User.find({ role: { $in: ["admin", "employee"] }, isActive: true })
      .select("role isOwner modules").lean();
    const backup = await readBackupStatus();

    const modules = await Promise.all(MODULES.map(async (module) => {
      const people = staff.filter((user) => effectiveModules(user).some((entry) => entry.key === module.key)).length;
      // Planned modules have no database until their setting exists.
      let storage = null;
      let storageError = null;
      if (module.status === "active" || ownsDatabase(module.key)) {
        try {
          storage = await getDatabaseUsage(module.key);
        } catch (error) {
          storageError = "Database unavailable";
          console.error(`Storage check failed for ${module.key}:`, error.message);
        }
      }
      const backupEntry = backup?.databases?.find((entry) => entry.key === module.key) ||
        (!ownsDatabase(module.key) ? backup?.databases?.find((entry) => entry.key === "core") : null);
      return {
        key: module.key,
        name: module.name,
        description: module.description,
        status: module.status,
        phase: module.phase,
        people,
        storage,
        storageError,
        lastBackup: backupEntry ? { ok: backupEntry.ok === true, at: backup.finishedAt, bytes: backupEntry.bytes ?? null } : null,
      };
    }));

    return res.json({ success: true, modules, backupFinishedAt: backup?.finishedAt || null, backupState: backup?.state || "missing",
      // The off-site copy (Backblaze B2): null when the job has no off-site settings. The bucket name only, never a key.
      backupOffsite: backup?.offsite && typeof backup.offsite === "object" ? { ok: backup.offsite.ok === true, bucket: typeof backup.offsite.bucket === "string" ? backup.offsite.bucket : null } : null });
  } catch (error) {
    console.error("Module overview error:", error);
    return res.status(500).json({ success: false, message: "Unable to load modules." });
  }
};

const PAGE_SIZE = 50;
const isDay = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);

// GET /api/hub/admin/activity?module=&actor=&from=YYYY-MM-DD&to=YYYY-MM-DD&page=1 — owners only.
const getActivity = async (req, res) => {
  try {
    if (!(await canManageAdmins(req.user))) {
      return res.status(403).json({ success: false, message: "Only an owner can read the activity log." });
    }
    const { module, actor, from, to } = req.query;
    const page = Math.max(1, Math.min(1000, Number.parseInt(req.query.page, 10) || 1));
    const filter = {};
    if (typeof module === "string" && module) filter.module = module;
    if (typeof actor === "string" && actor) {
      if (!mongoose.isValidObjectId(actor)) return res.status(400).json({ success: false, message: "Invalid person." });
      filter.actor = actor;
    }
    if (isDay(from) || isDay(to)) {
      filter.createdAt = {};
      if (isDay(from)) filter.createdAt.$gte = new Date(`${from}T00:00:00.000+05:30`);
      if (isDay(to)) filter.createdAt.$lte = new Date(`${to}T23:59:59.999+05:30`);
    }
    // ?q= searches who did it, what it was done to, and the action's words ("payment", "assigned").
    const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 80) : "";
    if (q) {
      const pattern = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      const actions = Object.entries(ACTIONS).filter(([key, label]) => pattern.test(label) || pattern.test(key)).map(([key]) => key);
      filter.$or = [{ actorName: pattern }, { targetName: pattern }, ...(actions.length ? [{ action: { $in: actions } }] : [])];
    }

    const [entries, total] = await Promise.all([
      ActivityLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean(),
      ActivityLog.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      page,
      pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
      total,
      entries: entries.map((entry) => ({ ...entry, label: ACTIONS[entry.action] || entry.action })),
    });
  } catch (error) {
    console.error("Activity log error:", error);
    return res.status(500).json({ success: false, message: "Unable to load the activity log." });
  }
};

// GET /api/hub/summary/content — counts for the hub home. Pending orders for
// anyone with Content; cash-on-delivery still to collect for admins, who own
// the COD page.
const PENDING_PREVIEW = 3;
// Order states as the order lists use them (client/src/utils/orderAttention.js, orderListState.js).
const OPEN_ORDER = ["pending", "processing", "confirmed", "in_progress", "on_hold"];
const CLOSED_ORDER = ["completed", "cancelled", "delivered", "rejected"];

const getContentSummary = async (req, res) => {
  try {
    const live = { archivedAt: null };
    const mineQuery = { ...live, assignedTo: req.user._id, orderStatus: { $nin: ["completed", "cancelled"] } };
    // "To start" leaves out orders assigned to this person: the queue lists those under
    // "assigned to you", and one order must not be counted twice.
    const toStartQuery = { ...live, orderStatus: "pending", assignedTo: { $ne: req.user._id } };
    // Orders this person moved on today, as the server recorded it: a status they changed, or a
    // payment they marked. The hub home counts these as cleared, so work that left the queue
    // for another reason (someone else took it, it was archived) is not counted.
    const dayStart = officeDayStart();
    const clearedQuery = { updatedAt: { $gte: dayStart }, $or: [
      { statusHistory: { $elemMatch: { changedBy: req.user._id, changedAt: { $gte: dayStart }, source: "manual" } } },
      { activity: { $elemMatch: { actor: req.user._id, at: { $gte: dayStart }, type: "payment_status" } } },
    ] };
    // Same definitions as the Content overview's list (client/src/utils/orderAttention.js), so a count
    // on Home matches the list its link opens: cash and cheque payments not yet paid, on orders still live.
    const codQuery = { ...live, paymentMethod: { $in: ["cod", "cheque"] }, paymentStatus: { $nin: ["paid", "collected"] }, orderStatus: { $nin: ["cancelled", "rejected"] } };
    const admin = req.user.role === "admin";
    // The team's side of the order work, for people who assign it: open orders nobody has, and open
    // orders past their due day.
    const team = admin || hasModuleAccess(req.user, "content", "manage");
    const unassignedQuery = { ...live, orderStatus: { $in: OPEN_ORDER }, $or: [{ assignedTo: null }, { assignedTo: { $exists: false } }] };
    const overdueQuery = { ...live, orderStatus: { $nin: CLOSED_ORDER }, dueDate: { $ne: null, $lt: dayStart } };
    const [unassignedCount, unassignedFirst, overdueOrders, newEnquiries] = await Promise.all([
      team ? Order.countDocuments(unassignedQuery) : null,
      team ? Order.find(unassignedQuery).sort({ createdAt: 1 }).limit(PENDING_PREVIEW).select("orderNumber client service items.service createdAt")
        .populate("client", "name username").populate("service", "name").populate("items.service", "name").lean() : [],
      team ? Order.countDocuments(overdueQuery) : null,
      // Website enquiries waiting for a first reply; the list itself is for admins only.
      admin ? ContactSubmission.countDocuments({ status: "new" }) : null,
    ]);
    const [pendingOrders, toStart, codToCollect, codFirst, oldest, mineCount, mineFirst, clearedToday] = await Promise.all([
      Order.countDocuments({ ...live, orderStatus: "pending" }),
      Order.countDocuments(toStartQuery),
      admin ? Order.countDocuments(codQuery) : null,
      // The longest-waiting COD payments, so the home can name them.
      admin ? Order.find(codQuery).sort({ createdAt: 1 }).limit(PENDING_PREVIEW).select("orderNumber client createdAt").populate("client", "name username").lean() : [],
      // The longest-waiting few, so the home can start them in one click.
      Order.find(toStartQuery).sort({ createdAt: 1 }).limit(PENDING_PREVIEW)
        .select("orderNumber client service items.service createdAt")
        .populate("client", "name username").populate("service", "name").populate("items.service", "name").lean(),
      // Open orders assigned to this person, earliest due first (no due day last).
      Order.countDocuments(mineQuery),
      Order.aggregate([
        { $match: mineQuery },
        { $addFields: { dueSort: { $ifNull: ["$dueDate", new Date("9999-12-31")] } } },
        { $sort: { dueSort: 1, createdAt: 1 } }, { $limit: PENDING_PREVIEW },
        { $project: { _id: 1 } },
      ]),
      Order.countDocuments(clearedQuery),
    ]);
    const mineDocs = mineFirst.length ? await Order.find({ _id: { $in: mineFirst.map((entry) => entry._id) } })
      .select("orderNumber client service items.service orderStatus dueDate createdAt")
      .populate("client", "name username").populate("service", "name").populate("items.service", "name").lean() : [];
    const byId = new Map(mineDocs.map((order) => [String(order._id), order]));
    const mine = mineFirst.map((entry) => byId.get(String(entry._id))).filter(Boolean).map((order) => ({
      id: String(order._id),
      number: order.orderNumber || "",
      client: order.client?.name || order.client?.username || "",
      service: order.items?.[0]?.service?.name || order.service?.name || "",
      status: order.orderStatus,
      dueDate: order.dueDate ? new Date(order.dueDate).toISOString().slice(0, 10) : null,
    }));
    const pending = oldest.map((order) => ({
      id: String(order._id),
      number: order.orderNumber || "",
      client: order.client?.name || order.client?.username || "",
      service: order.items?.[0]?.service?.name || order.service?.name || "",
      services: Math.max(order.items?.length || 0, 1),
      placedAt: order.createdAt,
    }));
    const unassigned = unassignedFirst.map((order) => ({
      id: String(order._id),
      number: order.orderNumber || "",
      client: order.client?.name || order.client?.username || "",
      service: order.items?.[0]?.service?.name || order.service?.name || "",
      placedAt: order.createdAt,
    }));
    const cod = codFirst.map((order) => ({
      id: String(order._id),
      number: order.orderNumber || "",
      client: order.client?.name || order.client?.username || "",
      placedAt: order.createdAt,
    }));
    res.set("Cache-Control", "no-store");
    return res.json({ success: true, clearedToday, pendingOrders, toStart, codToCollect, cod, pending, assignedToMe: mineCount, assigned: mine,
      unassignedCount, unassigned, overdueOrders, newEnquiries,
      canStart: hasModuleAccess(req.user, "content", "edit"), canSeeMoney: hasModuleAccess(req.user, "content", "manage") });
  } catch (error) {
    console.error("Content summary error:", error);
    return res.status(500).json({ success: false, message: "Unable to load the order summary." });
  }
};

const DAY_MS = 24 * 60 * 60 * 1000;
const TIME_ZONE = "Asia/Kolkata";
const INSIGHT_DAYS = new Set([7, 30, 90]);
const dayKey = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);

// GET /api/hub/insights/content?days=30 — orders and order value per day for the
// period, with the period before it for comparison. Cancelled orders are left
// out of value; "collected" counts paid or collected orders only.
const getContentInsights = async (req, res) => {
  try {
    const days = INSIGHT_DAYS.has(Number(req.query.days)) ? Number(req.query.days) : 30;
    const now = new Date();
    const start = new Date(now.getTime() - days * DAY_MS);
    const previousStart = new Date(start.getTime() - days * DAY_MS);
    const live = { archivedAt: null };
    const valueOf = { $cond: [{ $eq: ["$orderStatus", "cancelled"] }, 0, "$amount"] };
    const collectedOf = { $cond: [{ $in: ["$paymentStatus", ["paid", "collected"]] }, "$amount", 0] };

    const [daily, previous] = await Promise.all([
      Order.aggregate([
        { $match: { ...live, createdAt: { $gte: start, $lte: now } } },
        { $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: TIME_ZONE } },
          orders: { $sum: 1 }, value: { $sum: valueOf }, collected: { $sum: collectedOf },
          completed: { $sum: { $cond: [{ $eq: ["$orderStatus", "completed"] }, 1, 0] } },
        } },
      ]),
      Order.aggregate([
        { $match: { ...live, createdAt: { $gte: previousStart, $lt: start } } },
        { $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: TIME_ZONE } },
          orders: { $sum: 1 }, value: { $sum: valueOf }, collected: { $sum: collectedOf },
          completed: { $sum: { $cond: [{ $eq: ["$orderStatus", "completed"] }, 1, 0] } },
        } },
      ]),
    ]);

    // Every day of the period appears, so a chart never skips quiet days.
    const byDay = new Map(daily.map((row) => [row._id, row]));
    const series = [];
    for (let i = days - 1; i >= 0; i -= 1) {
      const date = dayKey(new Date(now.getTime() - i * DAY_MS));
      const row = byDay.get(date);
      series.push({ date, orders: row?.orders || 0, value: row?.value || 0, collected: row?.collected || 0 });
    }
    // The period before, day by day on the same positions, so a chart can lay the two side by side.
    const beforeByDay = new Map(previous.map((row) => [row._id, row]));
    const previousSeries = [];
    for (let i = days - 1; i >= 0; i -= 1) {
      const date = dayKey(new Date(now.getTime() - (i + days) * DAY_MS));
      const row = beforeByDay.get(date);
      previousSeries.push({ date, orders: row?.orders || 0, value: row?.value || 0 });
    }
    const sum = (rows, key) => rows.reduce((total, row) => total + (row[key] || 0), 0);
    const current = { orders: sum(daily, "orders"), value: sum(daily, "value"), collected: sum(daily, "collected"), completed: sum(daily, "completed") };
    const before = { orders: sum(previous, "orders"), value: sum(previous, "value"), collected: sum(previous, "collected"), completed: sum(previous, "completed") };

    res.set("Cache-Control", "no-store");
    return res.json({
      success: true, days, series, previousSeries,
      totals: current,
      previous: { orders: before.orders, value: before.value, collected: before.collected, completed: before.completed },
    });
  } catch (error) {
    console.error("Content insights error:", error);
    return res.status(500).json({ success: false, message: "Unable to load order insights." });
  }
};

// GET /api/hub/insights/content/breakdown?days=7|30|90 — top services and clients, returning
// clients and time to complete for the period, plus money still owed and open work per person now.
const INSIGHT_LIMIT = 5000;
const getContentBreakdown = async (req, res) => {
  try {
    const days = INSIGHT_DAYS.has(Number(req.query.days)) ? Number(req.query.days) : 30;
    const now = new Date();
    const start = new Date(now.getTime() - days * DAY_MS);
    const [periodOrders, completedOrders, openOrders] = await Promise.all([
      Order.find({ archivedAt: null, createdAt: { $gte: start, $lte: now } })
        .select("client amount orderStatus serviceSnapshot.name items.amount items.serviceSnapshot.name")
        .populate("client", "name username").limit(INSIGHT_LIMIT).lean(),
      Order.find({ archivedAt: null, statusHistory: { $elemMatch: { newStatus: "completed", changedAt: { $gte: start } } } })
        .select("createdAt statusHistory").limit(INSIGHT_LIMIT).lean(),
      Order.find({ archivedAt: null, $or: [{ orderStatus: { $nin: ["completed", "delivered", "cancelled", "rejected"] } }, { paymentStatus: "pending" }] })
        .select("orderStatus paymentStatus amount assignedTo dueDate")
        .populate("assignedTo", "name username").limit(INSIGHT_LIMIT).lean(),
    ]);
    const clientIds = [...new Set(periodOrders.map((order) => String(order.client?._id || order.client || "")).filter(Boolean))];
    const returningIds = clientIds.length
      ? await Order.distinct("client", { client: { $in: clientIds }, createdAt: { $lt: start } })
      : [];
    res.set("Cache-Control", "no-store");
    return res.json({ success: true, days, ...buildOrderInsights({ periodOrders, returningIds, completedOrders, openOrders, start, today: dayKey(now) }) });
  } catch (error) {
    console.error("Content breakdown error:", error);
    return res.status(500).json({ success: false, message: "Unable to load order insights." });
  }
};

// GET /api/hub/notifications/content — the newest orders of the last 14 days,
// for the bell in the top bar. Read state is kept by the browser.
const getContentNotifications = async (req, res) => {
  try {
    const since = new Date(Date.now() - 14 * DAY_MS);
    // Admins hand the work out, so they hear about every order. Staff hear about the orders on
    // their own name: messages and reviews there, not every new order or every client's message.
    const isAdmin = req.user.role === "admin";
    const mine = isAdmin ? null : (await Order.find({ assignedTo: req.user._id, archivedAt: null }).select("_id").lean()).map((order) => order._id);
    const [orders, messages, reviewed] = await Promise.all([
      isAdmin ? Order.find({ archivedAt: null, createdAt: { $gte: since } })
        .sort({ createdAt: -1 }).limit(15)
        .select("_id orderNumber amount paymentMethod createdAt client")
        .populate("client", "name username")
        .lean() : [],
      // Client messages and deliverable reviews: things the team needs to answer.
      OrderMessage.find({ fromTeam: false, createdAt: { $gte: since }, ...(mine ? { order: { $in: mine } } : {}) })
        .sort({ createdAt: -1 }).limit(15)
        .select("order author body links createdAt").populate("author", "name username").lean(),
      Order.find({ archivedAt: null, updatedAt: { $gte: since }, "fulfillmentHistory.review": { $exists: true }, ...(mine ? { _id: { $in: mine } } : {}) })
        .sort({ updatedAt: -1 }).limit(15)
        .select("_id orderNumber client +fulfillmentHistory").populate("client", "name username").lean(),
    ]);
    const base = req.user.role === "admin" ? "/admin/orders" : "/staff/orders";
    const numberIds = [...new Set(messages.map((message) => String(message.order)))];
    const numbers = new Map((numberIds.length ? await Order.find({ _id: { $in: numberIds } }).select("orderNumber").lean() : [])
      .map((order) => [String(order._id), order.orderNumber]));
    const who = (user) => user?.name || user?.username || "A client";
    const reviews = reviewed.flatMap((order) => (order.fulfillmentHistory || [])
      .filter((entry) => entry.review && new Date(entry.at) >= since)
      .map((entry) => ({
        id: `review:${order._id}:${entry.deliverableKey}:${new Date(entry.at).toISOString()}`,
        module: "content",
        kind: "review",
        title: entry.review === "approved" ? `${who(order.client)} approved a deliverable` : `${who(order.client)} asked for changes`,
        detail: `Order ${order.orderNumber}${entry.deliverableKey ? ` · deliverable ${entry.deliverableKey}` : ""}`,
        at: new Date(entry.at).toISOString(),
        to: `${base}/${order._id}`,
      })));
    res.set("Cache-Control", "no-store");
    return res.json({
      success: true,
      items: [...messageNotificationItems(messages, numbers, {
        title: (message) => `${who(message.author)} sent a message`,
        to: (id) => `${base}/${id}#messages`,
      }), ...reviews, ...orders.map((order) => ({
        id: `order:${order._id}`,
        module: "content",
        kind: "order",
        title: `New order ${order.orderNumber}`,
        detail: `${order.client?.name || order.client?.username || "A client"} · ₹${Number(order.amount || 0).toLocaleString("en-IN")}${order.paymentMethod === "cod" ? " · COD" : ""}`,
        at: order.createdAt,
        to: `${base}/${order._id}`,
      }))].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 30),
    });
  } catch (error) {
    console.error("Content notifications error:", error);
    return res.status(500).json({ success: false, message: "Unable to load notifications." });
  }
};

const SEARCH_LIMIT = 5;
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// GET /api/hub/search?q= — records for the Ctrl K palette, limited to what this person
// can open: orders (Content), and for admins also people and services. Plain text only;
// the query is escaped before it becomes a pattern.
const searchHub = async (req, res) => {
  try {
    const q = String(req.query.q || "").trim().slice(0, 60);
    res.set("Cache-Control", "no-store");
    if (q.length < 2) return res.json({ success: true, orders: [], people: [], services: [] });
    const pattern = new RegExp(escapeRegex(q), "i");
    const isAdmin = req.user.role === "admin";
    const seesOrders = isAdmin || (req.user.role === "employee" && hasModuleAccess(req.user, "content", "view"));
    const matchingPeople = seesOrders || isAdmin
      ? await User.find({ $or: [{ name: pattern }, { email: pattern }, { username: pattern }] }).select("name email username role").limit(50).lean()
      : [];
    const [orders, services] = await Promise.all([
      seesOrders
        ? Order.find({ archivedAt: null, $or: [{ orderNumber: pattern }, { client: { $in: matchingPeople.filter((person) => person.role === "client").map((person) => person._id) } }] })
          .sort({ createdAt: -1 }).limit(SEARCH_LIMIT).select("orderNumber client service items.service orderStatus createdAt")
          .populate("client", "name username").populate("service", "name").populate("items.service", "name").lean()
        : [],
      isAdmin ? Service.find({ name: pattern }).sort({ name: 1 }).limit(SEARCH_LIMIT).select("name category isActive").lean() : [],
    ]);
    const root = isAdmin ? "/admin/orders" : "/staff/orders";
    return res.json({
      success: true,
      orders: orders.map((order) => ({
        id: String(order._id), to: `${root}/${order._id}`, number: order.orderNumber || "", status: order.orderStatus,
        client: order.client?.name || order.client?.username || "", service: order.items?.[0]?.service?.name || order.service?.name || "",
      })),
      people: isAdmin ? matchingPeople.slice(0, SEARCH_LIMIT).map((person) => ({
        id: String(person._id), to: `/admin/users/${person._id}`, name: person.name || person.username || person.email, email: person.email || "", role: person.role,
      })) : [],
      services: services.map((service) => ({ id: String(service._id), to: `/admin/services/${service._id}/edit`, name: service.name, category: service.category || "", active: service.isActive !== false })),
    });
  } catch (error) {
    console.error("Hub search error:", error);
    return res.status(500).json({ success: false, message: "Search isn't working right now." });
  }
};

module.exports = { getMyModules, getModuleStatus, getModuleOverview, getActivity, getContentSummary, getContentInsights, getContentBreakdown, getContentNotifications, searchHub };
