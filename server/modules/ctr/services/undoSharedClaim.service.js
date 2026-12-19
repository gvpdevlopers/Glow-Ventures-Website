const mongoose = require("../db/mongoose");
const TaskExecution = require("../models/TaskExecution");
const InstagramCTRCheck = require("../models/InstagramCTRCheck");
const QuoraCTRCheck = require("../models/QuoraCTRCheck");
const RedditCTRCheck = require("../models/RedditCTRCheck");
const { businessDate, claimDateRange } = require("../utils/businessDate");
const verificationRuns = require("./verificationRun.service");

async function undoSharedClaim({ claimId, accountId, platform, profile }) {
  if (!["instagram", "quora", "reddit"].includes(platform) || !mongoose.isValidObjectId(claimId) || !mongoose.isValidObjectId(accountId) || (platform === "quora" && ![1, 2].includes(Number(profile)))) {
    return { status: 400, message: "Invalid claim or profile." };
  }
  const day = businessDate();
  const { start, end } = claimDateRange(day);
  const taskId = platform === "quora" ? `daily_ctr_quora_profile_${Number(profile)}` : "daily_ctr";
  const locked = await verificationRuns.runWithLock(platform, async () => {
    if (platform === "reddit") {
      if (await RedditCTRCheck.exists({ _id: { $ne: claimId }, redditAccountId: accountId, date: day })) return { status: 409, message: "Multiple marks exist for this account today. An admin must review them before undoing." };
      const deleted = await RedditCTRCheck.deleteOne({ _id: claimId, redditAccountId: accountId, date: day, status: "pending", verifiedAt: null });
      return deleted.deletedCount === 1 ? { status: 200, message: "The shared mark was undone." } : { status: 409, message: "This claim changed or verification has already been attempted. Refresh the list." };
    }
    const claim = await TaskExecution.findOne({ _id: claimId, accountId, platform, taskId, taskDate: { $gte: start, $lt: end } }).lean();
    if (!claim) return { status: 409, message: "This claim has changed or is not an individual claim for today. Refresh the list." };
    const duplicate = await TaskExecution.exists({ _id: { $ne: claim._id }, accountId, platform, taskId, taskDate: { $gte: start, $lt: end } });
    if (duplicate) return { status: 409, message: "Multiple marks exist for this account today. An admin must review them before undoing." };
    const check = platform === "quora"
      ? await QuoraCTRCheck.findOne({ quoraAccountId: accountId, date: day, $or: [{ claimMode: { $ne: "profile" } }, { [`profileResults.profile${Number(profile)}`]: { $exists: true, $ne: null } }] }).lean()
      : await InstagramCTRCheck.findOne({ instagramAccountId: accountId, date: day }).lean();
    // Any existing observation or attempt for this profile must be retained.
    if (check) {
      return { status: 409, message: "Verification has already been attempted for this claim; it cannot be undone." };
    }
    const deleted = await TaskExecution.deleteOne({ _id: claim._id, accountId, platform, taskId, taskDate: { $gte: start, $lt: end } });
    if (deleted.deletedCount !== 1) return { status: 409, message: "This claim changed. Refresh the list and try again." };
    return { status: 200, message: "The shared mark was undone." };
  }, { operation: "claim_undo", source: "manual" });
  return locked.started ? locked.result : { status: 409, message: "Verification or account management is running. Try again when it finishes." };
}
module.exports = { undoSharedClaim };
