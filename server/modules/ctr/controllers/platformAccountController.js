const PlatformAccount = require("../models/PlatformAccount");
const { isId, text, httpUrl, platform: readPlatform, answerError, InputError } = require("../utils/validate");

// "My accounts": each person's own platform profiles. No passwords are kept
// here (the old app had a development-only plain-text field; the hub drops it,
// see utils/ctrImport.js).
const ACCOUNT_STATES = ["active", "not_active"];

function readState(value) {
  if (value === undefined) return undefined;
  if (!ACCOUNT_STATES.includes(value)) throw new InputError("Status must be active or not active.");
  return value;
}

exports.addPlatformAccount = async (req, res) => {
  try {
    const account = await PlatformAccount.create({
      ownerUserId: req.user._id,
      platform: readPlatform(req.body?.platform),
      username: text(req.body?.username, "Username", { max: 120 }),
      profileLink: httpUrl(req.body?.profileLink, "Profile link"),
      status: readState(req.body?.status) || "active",
    });
    res.status(201).json({ message: "Platform account added successfully", account });
  } catch (error) {
    answerError(res, error, "Failed to add platform account");
  }
};

exports.getMyPlatformAccounts = async (req, res) => {
  try {
    const accounts = await PlatformAccount.find({ ownerUserId: req.user._id }).select("-devPlatformPasswordEncrypted").sort({ createdAt: 1, _id: 1 });
    res.json(accounts);
  } catch (error) {
    answerError(res, error, "Failed to fetch accounts");
  }
};

exports.updateMyPlatformAccount = async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: "Account not found" });
    const updates = {};
    if (req.body?.username !== undefined) updates.username = text(req.body.username, "Username", { max: 120 });
    if (req.body?.profileLink !== undefined) updates.profileLink = httpUrl(req.body.profileLink, "Profile link");
    if (req.body?.status !== undefined) updates.status = readState(req.body.status);
    if (!Object.keys(updates).length) return res.status(400).json({ message: "Nothing to change." });
    const account = await PlatformAccount.findOneAndUpdate({ _id: req.params.id, ownerUserId: req.user._id }, { $set: updates }, { returnDocument: "after", runValidators: true }).select("-devPlatformPasswordEncrypted");
    if (!account) return res.status(404).json({ message: "Account not found" });
    res.json({ message: "Platform account updated successfully", account });
  } catch (error) {
    answerError(res, error, "Failed to update platform account");
  }
};

exports.deleteMyPlatformAccount = async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: "Account not found" });
    const deleted = await PlatformAccount.findOneAndDelete({ _id: req.params.id, ownerUserId: req.user._id });
    if (!deleted) return res.status(404).json({ message: "Account not found" });
    res.json({ message: "Platform account deleted successfully" });
  } catch (error) {
    answerError(res, error, "Failed to delete platform account");
  }
};

// Managers: everyone's accounts.
exports.getAllPlatformAccounts = async (req, res) => {
  try {
    const accounts = await PlatformAccount.find().select("-devPlatformPasswordEncrypted").populate("ownerUserId", "fullName username role");
    res.json(accounts);
  } catch (error) {
    answerError(res, error, "Failed to fetch all platform accounts");
  }
};
