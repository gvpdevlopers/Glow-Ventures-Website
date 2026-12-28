const express = require("express");

const { getMyModules, getModuleStatus, getModuleOverview, getActivity, getContentSummary, getContentInsights, getContentBreakdown, getContentNotifications, searchHub } = require("../controllers/hubController");
const protect = require("../middleware/auth");
const adminOnly = require("../middleware/admin");
const orderStaff = require("../middleware/orderStaff");
const contentManager = require("../middleware/contentManager");

const router = express.Router();

// Staff and admins: the modules they can open. Clients use the client area.
router.get("/modules", protect, (req, res, next) => (
  ["admin", "employee"].includes(req.user.role)
    ? next()
    : res.status(403).json({ success: false, message: "Hub access is for team members." })
), getMyModules);
router.get("/modules/:key/status", protect, getModuleStatus);

router.get("/summary/content", protect, orderStaff, getContentSummary);
// Company money: owners and managers only.
router.get("/insights/content", protect, orderStaff, contentManager, getContentInsights);
router.get("/insights/content/breakdown", protect, orderStaff, contentManager, getContentBreakdown);
router.get("/notifications/content", protect, orderStaff, getContentNotifications);

// Ctrl K record search; each kind of record is filtered by access inside.
router.get("/search", protect, (req, res, next) => (
  ["admin", "employee"].includes(req.user.role) ? next() : res.status(403).json({ success: false, message: "Hub access is for team members." })
), searchHub);

router.get("/admin/modules", protect, adminOnly, getModuleOverview);
router.get("/admin/activity", protect, adminOnly, getActivity);

module.exports = router;
