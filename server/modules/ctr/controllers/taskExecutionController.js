// Older daily-mark routes (/task-executions). The screens use /ctr and /reddit;
// these answer the same way so an old caller cannot write a mark the monitors miss.
const TaskExecution = require("../models/TaskExecution");
const { markSharedClaim } = require("../services/dailyClaim.service");
const { markCTRDone } = require("./redditCTR.controller");
const { businessDate, claimDateRange } = require("../utils/businessDate");

exports.markTaskDone = async (req, res) => {
  try {
    const { accountId, platform = "instagram", profile } = req.body || {};
    if (["instagram", "quora"].includes(platform)) {
      const claim = await markSharedClaim({ accountId, platform, employeeId: req.user._id, profile });
      return res.json({ success: true, markedBy: claim.employeeId });
    }
    if (platform === "reddit") {
      req.body = { redditAccountId: accountId };
      return markCTRDone(req, res);
    }
    return res.status(400).json({ message: "Invalid platform" });
  } catch (err) {
    if (!err.status) console.error("CTR mark failed:", err.message);
    return res.status(err.status || 500).json({ message: err.status ? err.message : "Failed to mark CTR" });
  }
};

/** The caller's own marks for today (business day, India time). */
exports.getTodayExecutions = async (req, res) => {
  try {
    const { start, end } = claimDateRange(businessDate());
    const executions = await TaskExecution.find({ employeeId: req.user._id, taskDate: { $gte: start, $lt: end } }).select("accountId taskId platform");
    res.json(executions);
  } catch {
    res.status(500).json({ message: "Failed to fetch executions" });
  }
};

exports.adminResetExecution = async (req, res) => {
  try {
    const { id } = req.params;

    const execution = await TaskExecution.findById(id);
    if (!execution) {
      return res.status(404).json({ message: "Execution not found" });
    }

    if (["instagram", "quora"].includes(execution.platform)) return res.status(409).json({ message: "Use the shared claim undo action before verification." });

    await execution.deleteOne();

    res.json({ message: "CTR reset successfully" });
  } catch {
    res.status(500).json({ message: "Failed to reset CTR" });
  }
};
