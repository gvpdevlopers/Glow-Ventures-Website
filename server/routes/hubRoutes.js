const express = require("express");

const { getMyModules, getModuleOverview, getActivity, getContentSummary, getContentInsights, getContentBreakdown, getContentNotifications } = require("../controllers/hubController");
const protect = require("../middleware/auth");
const adminOnly = require("../middleware/admin");
const orderStaff = require("../middleware/orderStaff");

const router = express.Router();

// Staff and admins: the modules they can open. Clients use the client area.
router.get("/modules", protect, (req, res, next) => (
  ["admin", "employee"].includes(req.user.role)
    ? next()
    : res.status(403).json({ success: false, message: "Hub access is for team members." })
), getMyModules);

router.get("/summary/content", protect, orderStaff, getContentSummary);
router.get("/insights/content", protect, orderStaff, getContentInsights);
router.get("/insights/content/breakdown", protect, orderStaff, getContentBreakdown);
router.get("/notifications/content", protect, orderStaff, getContentNotifications);

router.get("/admin/modules", protect, adminOnly, getModuleOverview);
router.get("/admin/activity", protect, adminOnly, getActivity);

module.exports = router;
