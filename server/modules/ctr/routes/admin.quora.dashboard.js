const { businessDate, claimDateRange } = require("../utils/businessDate");
const express = require("express");
const { quoraResultEvidence } = require("../services/quoraResultEvidence");
const TaskExecution = require("../models/TaskExecution");
const QuoraCTRCheck = require("../models/QuoraCTRCheck");
const QuoraAccount = require("../models/QuoraAccount");
const { protect, isAdmin } = require("../middlewares/authMiddleware");
const router = express.Router();
router.get("/", protect, isAdmin, async (req, res) => {
  try {
    const date = req.query.date || businessDate();
    if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(`${date}T00:00:00Z`)) || new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date || date > businessDate()) return res.status(400).json({ message: "Choose a valid date on or before today." });
    const { start, end } = claimDateRange(date);
    const [checks, claims] = await Promise.all([
      QuoraCTRCheck.find({ date }).populate("employeeId", "fullName username").populate("quoraAccountId", "userId").lean(),
      TaskExecution.find({ platform: "quora", taskId: { $in: ["daily_ctr", "daily_ctr_quora_profile_1", "daily_ctr_quora_profile_2"] }, taskDate: { $gte: start, $lt: end } }).populate("employeeId", "fullName username").sort({ markedDoneAt: 1 }).lean(),
    ]);
    const ids = [...new Set(claims.map(c => String(c.accountId)))];
    const accounts = await QuoraAccount.find({ _id: { $in: ids } }).select("userId name2 email2 profileUrl2").lean();
    const accountsById = new Map(accounts.map(a => [String(a._id), a]));
    const checksById = new Map(checks.filter(c => c.quoraAccountId).map(c => [String(c.quoraAccountId._id), c]));
    const seen = new Set(), rows = [];
    const expandedClaims = claims.flatMap(claim => {
      const number = /profile_([12])$/.exec(claim.taskId)?.[1];
      const account = accountsById.get(String(claim.accountId));
      return number ? [{ claim, number }] : [{ claim, number: "1" }, ...((account?.name2 || account?.email2 || account?.profileUrl2) ? [{ claim, number: "2" }] : [])];
    });
    for (const { claim, number } of expandedClaims) {
      const accountId = String(claim.accountId);
      const key = `${accountId}:${number}`; if (seen.has(key)) continue; seen.add(key);
      const check = checksById.get(accountId); const result = check?.profileResults?.[`profile${number}`] || (claim.taskId === "daily_ctr" && number === "1" && check?.claimMode !== "profile" ? check : null);
      const actual = result?.actual, recordedStatus = result?.status || "pending";
      const { status, evidence, met } = quoraResultEvidence(result);
      rows.push({ _id: key, userId: accountsById.get(accountId)?.userId || check?.quoraAccountId?.userId || "-", profile: `Profile ${number}`, status, recordedStatus, evidence, met, attemptedAt: result?.metadata?.attemptedAt || null, following: actual && !["pending", "unavailable"].includes(status) ? actual.followingDelta : null, answers: actual && !["pending", "unavailable"].includes(status) ? (actual.newAnswersCount ?? actual.answersDelta ?? null) : null, questions: actual && !["pending", "unavailable"].includes(status) ? actual.questionsDelta : null, activityMeta: result?.activityMeta || null, error: result?.metadata?.error || (status === "pending" ? (claim.taskId === "daily_ctr" ? "Legacy claim; awaiting profile verification." : "Awaiting verification") : null), ctrDoneBy: claim.employeeId?.fullName || claim.employeeId?.username || "-", markedAt: claim.markedDoneAt, verifiedAt: result?.metadata?.verifiedAt || null });
    }
    // Preserve visibility for older results even when their original claim is missing.
    for (const check of checks) if (check.quoraAccountId && check.claimMode !== "profile" && !seen.has(`${check.quoraAccountId._id}:1`)) {
      const { status, evidence, met } = quoraResultEvidence(check);
      const available = !["pending", "unavailable"].includes(status);
      rows.push({ _id: `legacy-${check._id}`, userId: check.quoraAccountId.userId, profile: "Legacy result", status, evidence, met, following: available ? check.actual?.followingDelta : null, answers: available ? check.actual?.newAnswersCount : null, questions: available ? check.actual?.questionsDelta : null, activityMeta: check.activityMeta || null, ctrDoneBy: check.employeeId?.fullName || "-", markedAt: null, verifiedAt: check.metadata?.verifiedAt, error: check.metadata?.error || "Older row-level result." });
    }
    const summary = { total: rows.length, done: 0, partial: 0, suspicious: 0, not_done: 0, pending: 0, unavailable: 0 };
    for (const row of rows) if (summary[row.status] !== undefined) summary[row.status]++;
    res.json({ date, rows, summary });
  } catch (error) { console.error("Quora dashboard error:", error.message); res.status(500).json({ message: "Failed to load Quora CTR dashboard" }); }
});
module.exports = router;
