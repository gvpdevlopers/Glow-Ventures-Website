const { businessDate, claimDateRange } = require("../utils/businessDate");
﻿const crypto = require("crypto");
const mongoose = require("../db/mongoose");
const TaskExecution = require("../models/TaskExecution");
const InstagramAccount = require("../models/InstagramAccount");
const QuoraAccount = require("../models/QuoraAccount");

// Dates are stored as UTC midnight for the server's current business date,
// matching the existing daily claim format.
function todayKey() {
  return businessDate();
}

async function markSharedClaim({ accountId, platform, employeeId, profile }) {
  const models = { instagram: InstagramAccount, quora: QuoraAccount };
  if (!models[platform] || !mongoose.isValidObjectId(accountId)) {
    const error = new Error("Invalid platform or account"); error.status = 400; throw error;
  }
  accountId = new mongoose.Types.ObjectId(accountId).toHexString();
  if (!(await models[platform].exists({ _id: accountId }))) {
    const error = new Error("Account not found"); error.status = 404; throw error;
  }
  if (platform === "quora" && ![1, 2].includes(Number(profile))) { const error = new Error("Choose a Quora profile"); error.status = 400; throw error; }
  if (platform === "quora") {
    const account = await QuoraAccount.findById(accountId).lean();
    const number = Number(profile);
    if (!account || (number === 2 && !account.name2 && !account.email2 && !account.profileUrl2)) { const error = new Error("Quora profile not found"); error.status = 404; throw error; }
    if (account.archivedAt || account.deletedAt) { const error = new Error("This account is archived or deleted"); error.status = 409; throw error; }
    if ((account[`profileStatus${number}`] || account.status) === "not_working") { const error = new Error("This profile is not working"); error.status = 409; throw error; }
  }
  const taskId = platform === "quora" ? `daily_ctr_quora_profile_${Number(profile)}` : "daily_ctr";
  const day = todayKey();
  const { start, end } = claimDateRange(day);
  const filter = { accountId, platform, taskId, taskDate: { $gte: start, $lt: end } };
  if (platform === "quora") {
    const legacy = await TaskExecution.findOne({ accountId, platform, taskId: "daily_ctr", taskDate: { $gte: start, $lt: end } }).sort({ markedDoneAt: 1, _id: 1 });
    if (legacy) return legacy;
  }
  const existing = await TaskExecution.findOne(filter).sort({ markedDoneAt: 1, _id: 1 });
  if (existing) return existing;

  // A stable ObjectId makes simultaneous claims for the same account/day
  // converge on MongoDB's existing _id unique index, even with autoIndex off.
  const hash = crypto.createHash("sha256").update(`${platform}:${accountId}:${taskId}:${day}`).digest("hex").slice(0, 24);
  const _id = new mongoose.Types.ObjectId(hash);
  try {
    return await TaskExecution.findOneAndUpdate(
      { _id },
      { $setOnInsert: { accountId, platform, employeeId, taskId, taskDate: start, markedDoneAt: new Date() } },
      { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    if (error.code === 11000) {
      const claim = await TaskExecution.findById(_id);
      if (claim) return claim;
    }
    throw error;
  }
}

module.exports = { markSharedClaim };
