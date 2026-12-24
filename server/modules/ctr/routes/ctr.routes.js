const { businessDate, claimDateRange } = require("../utils/businessDate");
const express = require("express");
const mongoose = require("../db/mongoose");
const TaskExecution = require("../models/TaskExecution");
const RedditCTRCheck = require("../models/RedditCTRCheck");
const { protect } = require("../middlewares/authMiddleware");
const BHWCTRCheck = require("../models/BhwCTRCheck");
const { markSharedClaim } = require("../services/dailyClaim.service");
const { undoSharedClaim } = require("../services/undoSharedClaim.service");
const { markCTRDone } = require("../controllers/redditCTR.controller");

const router = express.Router();

/** Who made a claim, or null when it cannot be found (undoSharedClaim then answers). */
async function claimOwner(platform, claimId) {
  if (!mongoose.isValidObjectId(claimId)) return null;
  const claim = platform === "reddit"
    ? await RedditCTRCheck.findById(claimId).select("employeeId").lean()
    : await TaskExecution.findById(claimId).select("employeeId").lean();
  return claim?.employeeId ? String(claim.employeeId) : null;
}

// A mark can be undone by the person who made it, or by a manager.
router.post("/undo-done", protect, async (req, res) => {
  try {
    const { claimId, platform } = req.body || {};
    if (req.user.role !== "admin" && ["instagram", "quora", "reddit"].includes(platform)) {
      const owner = await claimOwner(platform, claimId);
      if (owner && owner !== String(req.user._id)) return res.status(403).json({ message: "Only the person who marked this account, or a manager, can undo the mark." });
    }
    const result = await undoSharedClaim(req.body || {});
    return res.status(result.status).json({ message: result.message });
  } catch (error) {
    // Keep the response generic, but retain a useful diagnostic in server logs.
    // Database errors can contain connection strings, so redact MongoDB URIs.
    const message = String(error?.message || "Unknown error").replace(/mongodb(?:\+srv)?:\/\/[^\s]+/gi, "[redacted MongoDB URI]");
    console.error("CTR undo failed:", { name: error?.name, code: error?.code, message });
    return res.status(503).json({ message: "Unable to safely undo the mark. Check verification status and try again." });
  }
});

/* =========================
   MARK CTR DONE
   Instagram and Quora: one shared claim per account (or profile) and day.
   Reddit: the same claim as POST /reddit/ctr-done, so the monitor sees it.
========================= */
router.post("/mark-done", protect, async (req, res) => {
  try {
    const { accountId, platform, profile } = req.body || {};
    const employeeId = req.user._id;

    if (!accountId) return res.status(400).json({ message: "Missing accountId" });
    if (!platform) return res.status(400).json({ message: "Missing platform" });
    if (!["instagram", "reddit", "quora", "bhw"].includes(platform)) return res.status(400).json({ message: "Invalid platform" });

    if (["instagram", "quora"].includes(platform)) {
      const claim = await markSharedClaim({ accountId, platform, employeeId, profile });
      return res.json({ success: true, markedBy: claim.employeeId });
    }

    if (platform === "reddit") {
      req.body = { redditAccountId: accountId };
      return markCTRDone(req, res);
    }

    // BlackHatWorld (switched off in the screens; see config/platforms.js).
    if (!mongoose.isValidObjectId(accountId)) return res.status(400).json({ message: "Invalid account" });
    const taskId = "daily_ctr";
    const taskDate = claimDateRange(businessDate()).start;
    await TaskExecution.findOneAndUpdate(
      { employeeId, accountId, taskId, taskDate },
      { $set: { employeeId, accountId, taskId, platform, taskDate, markedDoneAt: new Date() } },
      { upsert: true, returnDocument: "after" }
    );
    await BHWCTRCheck.findOneAndUpdate(
      { bhwAccountId: accountId, date: new Date().toISOString().slice(0, 10) },
      { status: "done_manual", meta: { fetchedAt: new Date(), source: "employee", error: null } },
      { upsert: true }
    );
    return res.json({ success: true });
  } catch (err) {
    if (!err.status) console.error("CTR mark failed:", err.message);
    return res.status(err.status || 500).json({ message: err.status ? err.message : "CTR failed" });
  }
});

/* =========================
   RESET TODAY: removes the caller's own non-shared marks for today.
========================= */
router.delete("/reset-today", protect, async (req, res) => {
  try {
    const { start, end } = claimDateRange(businessDate());
    await TaskExecution.deleteMany({
      employeeId: req.user._id,
      platform: { $nin: ["instagram", "quora"] },
      taskDate: { $gte: start, $lt: end },
    });
    return res.json({ success: true });
  } catch (err) {
    console.error("CTR reset failed:", err.message);
    return res.status(500).json({ message: "Reset failed" });
  }
});

/* =========================
   TODAY'S MARKS (shared Instagram and Quora claims, plus the caller's own others)
========================= */
router.get("/today", protect, async (req, res) => {
  try {
    const { start, end } = claimDateRange(businessDate());
    const executions = await TaskExecution.find({
      $or: [
        { platform: { $in: ["instagram", "quora"] } },
        { employeeId: req.user._id, platform: { $nin: ["instagram", "quora"] } },
      ],
      taskId: { $in: ["daily_ctr", "daily_ctr_quora_profile_1", "daily_ctr_quora_profile_2"] },
      taskDate: { $gte: start, $lt: end },
    }).select("accountId platform employeeId markedDoneAt taskId")
      .populate("employeeId", "fullName username")
      .sort({ markedDoneAt: 1, _id: 1 });

    return res.json(executions);
  } catch (err) {
    console.error("CTR today failed:", err.message);
    return res.status(500).json({ message: "Failed to fetch executions" });
  }
});

module.exports = router;
