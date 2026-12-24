const InstagramAccount = require("../models/InstagramAccount");
const { sendCsv, personName, dateOnly } = require("../utils/csv");
const { InputError, isId, text, secret, httpUrl, accountStatus, answerError } = require("../utils/validate");

// Shared Instagram accounts: everyone with edit access adds, edits and marks
// them; deleting one is for managers (routes/instagramAccountRoutes.js).
const READERS = {
  name: (value) => text(value, "Name", { max: 120 }),
  username: (value) => text(value, "Username", { max: 120 }),
  userId: (value) => {
    const clean = text(value, "User ID", { max: 20 });
    if (!/^\d+$/.test(clean) || !Number.isSafeInteger(Number(clean))) throw new InputError("Instagram user ID must be a number.");
    return Number(clean);
  },
  password: (value) => secret(value, "Password"),
  link: (value) => httpUrl(value, "Profile link"),
  status: (value) => accountStatus(value),
};

/** The fields present in `body`, checked. `required` lists the ones that must be there. */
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
  if (await InstagramAccount.exists({ userId, ...(exceptId ? { _id: { $ne: exceptId } } : {}) })) {
    throw new InputError(`Another Instagram account already uses user ID ${userId}.`, 409);
  }
}

exports.createInstagramAccount = async (req, res) => {
  try {
    const values = readFields(req.body, ["name", "username", "userId", "password", "link"]);
    delete values.status;
    await assertFreeUserId(values.userId);
    const account = await InstagramAccount.create({ ...values, ownedBy: req.user._id });
    res.status(201).json(account);
  } catch (error) {
    answerError(res, error, "Could not add the Instagram account");
  }
};

// Oldest first, the order the team has always seen.
exports.getAllInstagramAccounts = async (req, res) => {
  try {
    const accounts = await InstagramAccount.find().populate("ownedBy", "fullName username role").sort({ createdAt: 1, _id: 1 });
    res.json(accounts);
  } catch (error) {
    answerError(res, error, "Could not load Instagram accounts");
  }
};

exports.updateInstagramAccount = async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: "Account not found" });
    const updates = readFields(req.body);
    if (!Object.keys(updates).length) return res.status(400).json({ message: "Nothing to change." });
    await assertFreeUserId(updates.userId, req.params.id);
    const updated = await InstagramAccount.findByIdAndUpdate(req.params.id, { $set: updates }, { returnDocument: "after", runValidators: true });
    if (!updated) return res.status(404).json({ message: "Account not found" });
    res.json(updated);
  } catch (error) {
    answerError(res, error, "Could not save the Instagram account");
  }
};

exports.toggleInstagramStatus = async (req, res) => {
  try {
    const status = accountStatus(req.body?.status, "Account status");
    if (!isId(req.params.id)) return res.status(404).json({ message: "Account not found" });
    const updated = await InstagramAccount.findByIdAndUpdate(req.params.id, { $set: { status } }, { returnDocument: "after", runValidators: true });
    if (!updated) return res.status(404).json({ message: "Account not found" });
    res.json(updated);
  } catch (error) {
    answerError(res, error, "Could not change the account status");
  }
};

exports.deleteInstagramAccount = async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: "Account not found" });
    const deleted = await InstagramAccount.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: "Account not found" });
    res.json({ message: "Account deleted." });
  } catch (error) {
    answerError(res, error, "Could not delete the Instagram account");
  }
};

exports.exportInstagramCSV = async (req, res) => {
  try {
    const accounts = await InstagramAccount.find().populate("ownedBy", "fullName username").sort({ userId: 1 }).lean();
    sendCsv(res, "instagram_accounts.csv", [
      ["User ID", (a) => a.userId], ["Name", (a) => a.name], ["Username", (a) => a.username], ["Password", (a) => a.password],
      ["Profile link", (a) => a.link], ["Status", (a) => a.status], ["Added by", (a) => personName(a.ownedBy)], ["Added on", (a) => dateOnly(a.createdAt)],
    ], accounts);
  } catch (error) {
    answerError(res, error, "Could not export Instagram accounts");
  }
};
