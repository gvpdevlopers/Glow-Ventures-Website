const { businessDate, claimDateRange } = require("../utils/businessDate");
const { startRun, getRun } = require("../services/verificationRun.service");
const TaskExecution = require("../models/TaskExecution");
const InstagramCTRCheck = require("../models/InstagramCTRCheck");
const { runInstagramCTRVerification } = require("../cron/instagramCTR.cron");
const { pastDay, answerError } = require("../utils/validate");
const { apifySetupProblem, answerStart } = require("../services/apifySetup");

exports.verifyInstagramNow = (req, res) => answerStart(res, "instagram", "Instagram", () => startRun("instagram", () => runInstagramCTRVerification({ manual: true })));

// setup: why a run cannot start on this server, or null.
exports.getInstagramVerificationStatus = async (req, res) => res.json({ ...(await getRun("instagram")), setup: apifySetupProblem("instagram") });

// ?date=YYYY-MM-DD (India business day, today by default) shows an earlier day's results.
exports.getAdminInstagramDashboard = async (req, res) => {
  try {
    const today = pastDay(req.query.date, businessDate());

    const ctrChecks = await InstagramCTRCheck.find({ date: today })
      .populate("employeeId", "fullName username email")
      .populate("instagramAccountId", "username")
      .sort({ createdAt: -1 });

    const { start, end } = claimDateRange(today);
    const claims = await TaskExecution.find({ platform: "instagram", taskId: "daily_ctr", taskDate: { $gte: start, $lt: end } }).populate("employeeId", "fullName username").populate("accountId", "username").sort({ markedDoneAt: 1 }).lean();
    const claimByAccount = new Map();
    for (const claim of claims) if (claim.accountId && !claimByAccount.has(String(claim.accountId._id))) claimByAccount.set(String(claim.accountId._id), claim);
    const rows = ctrChecks.map((ctr, index) => ({
      accountId: String(ctr.instagramAccountId?._id || ctr.instagramAccountId || ""),
      markedAt: claimByAccount.get(String(ctr.instagramAccountId?._id || ctr.instagramAccountId))?.markedDoneAt || ctr.employeeSubmittedAt || null,
      sr: index + 1,
      username: ctr.instagramAccountId?.username || ctr.username,
      status: ctr.status,

      following: ctr?.status === "unavailable" ? null : (ctr?.deltas?.following ?? 0),
      posts: ctr?.status === "unavailable" ? null : (ctr?.deltas?.posts ?? 0),

      ctrDoneBy:
        ctr?.employeeId?.fullName ||
        ctr?.employeeId?.username ||
        ctr?.employeeId?.email ||
        "—",

      verifiedAt: ctr.verifiedAt || null,
      failureReasons: ctr.failureReasons || [],
    }));

    const checkedIds = new Set(rows.map((row) => row.accountId));
    for (const [accountId, claim] of claimByAccount) if (!checkedIds.has(accountId)) rows.push({ accountId, username: claim.accountId.username, status: "pending", following: null, posts: null, ctrDoneBy: claim.employeeId?.fullName || claim.employeeId?.username || "?", markedAt: claim.markedDoneAt, verifiedAt: null, failureReasons: ["Awaiting verification"] });
    const summary = {
      total: rows.length,
      pending: rows.filter(r => r.status === "pending").length,
      unavailable: rows.filter(r => r.status === "unavailable").length,
      done: rows.filter(r => r.status === "done").length,
      suspicious: rows.filter(r => r.status === "suspicious").length,
      not_done: rows.filter(r => r.status === "not_done").length,
    };

    return res.json({ date: today, summary, rows });
  } catch (err) {
    answerError(res, err, "Failed to load Instagram dashboard");
  }
};
