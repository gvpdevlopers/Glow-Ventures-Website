const RedditCTRCheck = require("../models/RedditCTRCheck");
const { businessDate } = require("../utils/businessDate");
const { startRun, getRun } = require("../services/verificationRun.service");
const { runRedditCTRVerification } = require("../cron/redditCTR.cron");
const { pastDay, answerError } = require("../utils/validate");
const { answerStart } = require("../services/apifySetup");

// ?date=YYYY-MM-DD (India business day, today by default) shows an earlier day's results.
exports.getTodayRedditCTRStatus = async (req, res) => {
  try {
    const date = pastDay(req.query.date, businessDate());
    const checks = await RedditCTRCheck.find({ date })
      .populate("employeeId", "fullName username")
      .populate("redditAccountId", "userId")
      .sort({ createdAt: -1 });
    const rows = checks.map((check, index) => ({
      sr: index + 1, ctrCheckId: check._id, userId: check.redditAccountId?.userId || "",
      usernames: { user1: check.username1, user2: check.username2 },
      status: check.status === "not_done" && !check.verifiedAt ? "pending" : check.status,
      actual: check.status === "unavailable" || !check.verifiedAt ? null : check.actual,
      failureReasons: check.status === "unavailable" ? check.failureReasons || [] : [],
      ctrDoneBy: check.employeeId?.fullName || check.employeeId?.username || "—",
      clickedAt: check.createdAt, lastVerifiedAt: check.verifiedAt || null,
    }));
    const summary = { total: rows.length, done: 0, suspicious: 0, not_done: 0, pending: 0, unavailable: 0 };
    for (const row of rows) if (Object.hasOwn(summary, row.status)) summary[row.status]++;
    return res.json({ date, summary, rows });
  } catch (error) {
    return answerError(res, error, "Failed to fetch CTR status");
  }
};

exports.verifyRedditNow = (req, res) => answerStart(res, "reddit", "Reddit", () => startRun("reddit", runRedditCTRVerification));

exports.getRedditVerificationStatus = async (req, res) => res.json({ ...(await getRun("reddit")), setup: null });
