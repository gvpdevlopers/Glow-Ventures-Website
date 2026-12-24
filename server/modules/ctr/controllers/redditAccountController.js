const RedditAccount = require("../models/RedditAccount");
const { sendCsv, personName, dateOnly } = require("../utils/csv");
const { InputError, isId, text, secret, accountStatus, answerError } = require("../utils/validate");

// Shared Reddit accounts (two users per row): everyone with edit access adds,
// edits and marks them; deleting one is for managers.
const READERS = {
  userId: (value) => text(value, "User ID", { max: 60 }),
  name1: (value) => text(value, "Name 1", { max: 120 }),
  email1: (value) => text(value, "Email 1", { max: 200 }),
  password1: (value) => secret(value, "Password 1"),
  name2: (value) => text(value, "Name 2", { max: 120 }),
  email2: (value) => text(value, "Email 2", { max: 200 }),
  password2: (value) => secret(value, "Password 2"),
  status: (value) => accountStatus(value),
};
const REQUIRED = ["userId", "name1", "email1", "password1", "name2", "email2", "password2"];

function readFields(body, required = []) {
  const values = {};
  for (const [key, read] of Object.entries(READERS)) {
    if (body?.[key] === undefined) {
      if (required.includes(key)) read(undefined);
      continue;
    }
    values[key] = read(body[key]);
  }
  return values;
}

async function assertFreeUserId(userId, exceptId) {
  if (userId === undefined) return;
  if (await RedditAccount.exists({ userId, ...(exceptId ? { _id: { $ne: exceptId } } : {}) })) {
    throw new InputError(`Another Reddit account already uses user ID ${userId}.`, 409);
  }
}

exports.createRedditAccount = async (req, res) => {
  try {
    const values = readFields(req.body, REQUIRED);
    delete values.status;
    await assertFreeUserId(values.userId);
    const account = await RedditAccount.create({ ...values, ownerEmployeeId: req.user._id });
    res.status(201).json(account);
  } catch (error) {
    answerError(res, error, "Could not add the Reddit account");
  }
};

exports.getAllRedditAccounts = async (req, res) => {
  try {
    const accounts = await RedditAccount.find().populate("ownerEmployeeId", "fullName username role").sort({ createdAt: -1 });
    res.json(accounts);
  } catch (error) {
    answerError(res, error, "Could not load Reddit accounts");
  }
};

// Managers and the team change the same fields; nothing else is written.
exports.updateRedditAccount = async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: "Account not found" });
    const updates = readFields(req.body);
    if (!Object.keys(updates).length) return res.status(400).json({ message: "Nothing to change." });
    await assertFreeUserId(updates.userId, req.params.id);
    const updated = await RedditAccount.findByIdAndUpdate(req.params.id, { $set: updates }, { returnDocument: "after", runValidators: true });
    if (!updated) return res.status(404).json({ message: "Account not found" });
    res.json(updated);
  } catch (error) {
    answerError(res, error, "Could not save the Reddit account");
  }
};

exports.toggleRedditStatus = async (req, res) => {
  try {
    const status = accountStatus(req.body?.status, "Account status");
    if (!isId(req.params.id)) return res.status(404).json({ message: "Account not found" });
    const updated = await RedditAccount.findByIdAndUpdate(req.params.id, { $set: { status } }, { returnDocument: "after", runValidators: true });
    if (!updated) return res.status(404).json({ message: "Account not found" });
    res.json(updated);
  } catch (error) {
    answerError(res, error, "Could not change the account status");
  }
};

exports.deleteRedditAccount = async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: "Account not found" });
    const deleted = await RedditAccount.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: "Account not found" });
    res.json({ message: "Account deleted." });
  } catch (error) {
    answerError(res, error, "Could not delete the Reddit account");
  }
};

exports.exportRedditCSV = async (req, res) => {
  try {
    const accounts = await RedditAccount.find().populate("ownerEmployeeId", "fullName username").sort({ createdAt: 1, _id: 1 }).lean();
    sendCsv(res, "reddit_accounts.csv", [
      ["User ID", (a) => a.userId],
      ["Name 1", (a) => a.name1], ["Email 1", (a) => a.email1], ["Password 1", (a) => a.password1],
      ["Name 2", (a) => a.name2], ["Email 2", (a) => a.email2], ["Password 2", (a) => a.password2],
      ["Status", (a) => a.status], ["Added by", (a) => personName(a.ownerEmployeeId)], ["Added on", (a) => dateOnly(a.createdAt)],
    ], accounts);
  } catch (error) {
    answerError(res, error, "Could not export Reddit accounts");
  }
};
