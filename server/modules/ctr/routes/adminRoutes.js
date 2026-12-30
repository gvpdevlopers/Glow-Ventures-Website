const express = require("express");
const User = require("../models/User");
const { protect, isAdmin } = require("../middlewares/authMiddleware");
const { ctrSummary } = require("../services/ctrSummary.service");

const router = express.Router();
const PEOPLE_FIELDS = "fullName username email role isActive createdAt";
const MANAGED_IN_HUB = "Add people, change access and reset passwords in Glow Hub, under People.";

// People come from Glow Hub. These lists stay so existing screens can name
// people; every change answers with where to make it instead.
router.get("/users", protect, isAdmin, async (req, res) => {
  try {
    const users = await User.find({ role: { $in: ["admin", "employee"] }, hubAccount: { $ne: false } }).select(PEOPLE_FIELDS).sort({ role: 1, fullName: 1 });
    res.json(users);
  } catch {
    res.status(500).json({ message: "Could not load people." });
  }
});

router.get("/employees", protect, isAdmin, async (req, res) => {
  try {
    const employees = await User.find({ role: "employee", hubAccount: { $ne: false } }).select(PEOPLE_FIELDS).sort({ createdAt: -1 });
    res.json(employees);
  } catch {
    res.status(500).json({ message: "Failed to fetch employees" });
  }
});

// Verified checks per day and per person, for the overview and analytics screens (read-only).
router.get("/ctr-summary", protect, isAdmin, async (req, res) => {
  try {
    res.json(await ctrSummary({ days: req.query.days }));
  } catch {
    res.status(500).json({ message: "Could not load the CTR summary." });
  }
});

const managedInHub = (req, res) => res.status(403).json({ message: MANAGED_IN_HUB });
router.put("/users/:id", protect, isAdmin, managedInHub);
router.post("/employees", protect, isAdmin, managedInHub);
router.put("/employees/:id/status", protect, isAdmin, managedInHub);
router.put("/employees/:id/reset-password", protect, isAdmin, managedInHub);
router.delete("/employees/:id", protect, isAdmin, managedInHub);

module.exports = router;
module.exports.MANAGED_IN_HUB = MANAGED_IN_HUB;
