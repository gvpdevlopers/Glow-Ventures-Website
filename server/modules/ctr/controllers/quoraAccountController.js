const QuoraAccount = require("../models/QuoraAccount");
const mongoose = require("../db/mongoose");
const { sendCsv, personName, dateOnly } = require("../utils/csv");
const { answerError } = require("../utils/validate");
const verificationRunService = require("../services/verificationRun.service");
const activeAccount = { archivedAt: null, deletedAt: null };

// ✅ EMPLOYEE / ADMIN — CREATE SINGLE
function normalizeQuoraProfileUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || !["quora.com", "www.quora.com"].includes(url.hostname.toLowerCase()) || url.username || url.password || url.port || !/^\/profile\/[^/]+\/?$/.test(url.pathname)) return null;
    return `https://www.quora.com${url.pathname.replace(/\/$/, "")}`;
  } catch { return null; }
}

exports.createQuoraAccount = async (req, res) => {
  try {
    const { userId: rawUserId, name1, email1, password1, name2, email2, password2 } =
      req.body;

    const userId = String(rawUserId ?? "").trim();

    if (!userId || !name1 || !email1 || !password1) return res.status(400).json({ message: "User ID and first account details are required." });
    if ([name2, email2, password2, req.body.profileUrl2].some(Boolean) && ![name2, email2, password2].every(value => typeof value === "string" && value.trim())) return res.status(400).json({ message: "Complete all second account details, or leave them empty." });
    const profileUrl = req.body.profileUrl ? normalizeQuoraProfileUrl(req.body.profileUrl) : null;
    if (req.body.profileUrl && !profileUrl) return res.status(400).json({ message: "Enter a valid HTTPS Quora profile URL." });

    const profileUrl2 = req.body.profileUrl2 ? normalizeQuoraProfileUrl(req.body.profileUrl2) : null;
    if (req.body.profileUrl2 && !profileUrl2) return res.status(400).json({ message: "Enter a valid second HTTPS Quora profile URL." });

    const locked = await verificationRunService.runWithLock("quora", async () => {
      if (await QuoraAccount.exists({ userId, ...activeAccount })) return null;
      return QuoraAccount.create({ ownerEmployeeId: req.user._id, userId, name1, email1, password1, name2, email2, password2, username: name1, profileUrl, profileUrl2 });
    }, { operation: "archive", source: "manual" });
    if (!locked.started) return res.status(409).json({ message: "Quora verification or another account operation is running. Please try again when it finishes." });
    if (!locked.result) return res.status(409).json({ message: "This user ID already has a Quora account. Refresh the account list to edit it." });
    res.status(201).json(locked.result);
  } catch (error) {
    answerError(res, error, "Could not add the Quora account");
  }
};

// Active accounts only (archived ones are on the archive screen).
exports.getAllQuoraAccounts = async (req, res) => {
  try {
    const accounts = await QuoraAccount.find(activeAccount).populate("ownerEmployeeId", "fullName username").sort({ createdAt: 1, _id: 1 });
    res.json(accounts);
  } catch (error) {
    answerError(res, error, "Could not load Quora accounts");
  }
};

// Reference view deliberately includes both current and archived accounts.
exports.getQuoraArchive = async (req, res) => {
  try {
    const accounts = await QuoraAccount.find({ deletedAt: null }).populate("ownerEmployeeId", "fullName username");
    res.json(accounts);
  } catch {
    res.status(500).json({ message: "Could not load Quora archive." });
  }
};

exports.bulkQuoraAccounts = async (req, res) => {
  const { action, ids, reason } = req.body || {};
  if (!["archive", "restore", "delete"].includes(action) || !Array.isArray(ids) || !ids.length || ids.length > 500 || ids.some(id => typeof id !== "string" || !mongoose.isValidObjectId(id)) || new Set(ids).size !== ids.length) {
    return res.status(400).json({ message: "Choose an action and between 1 and 500 distinct valid accounts." });
  }
  // Archiving can be undone from the archive; removing accounts cannot, so it is for managers.
  if (action === "delete" && req.user?.role !== "admin") return res.status(403).json({ message: "Deleting accounts needs manage access to CTR Monitor. Archive them instead, or ask a manager." });
  if (reason != null && (typeof reason !== "string" || reason.length > 500)) return res.status(400).json({ message: "Archive reason must be at most 500 characters." });
  try {
    const locked = await verificationRunService.runWithLock("quora", async () => {
      const selected = await QuoraAccount.find({ _id: { $in: ids }, deletedAt: null }).select("_id userId archivedAt").lean();
      if (selected.length !== ids.length) return { code: 409, body: { message: "Some selected accounts no longer exist. Refresh and try again." } };
      if (action === "archive" && selected.some(account => account.archivedAt)) return { code: 409, body: { message: "Some selected accounts are already archived. Refresh and try again." } };
      if (action === "restore" && selected.some(account => !account.archivedAt)) return { code: 409, body: { message: "Only archived accounts can be restored." } };
      if (action === "restore") {
        const userIds = selected.map(account => account.userId);
        if (new Set(userIds).size !== userIds.length || await QuoraAccount.exists({ userId: { $in: userIds }, ...activeAccount })) {
          return { code: 409, body: { message: "An active account already uses one of these user IDs, or multiple selected accounts share one. Resolve the conflict before restoring." } };
        }
      }
      const now = new Date();
      const updates = action === "archive" ? { archivedAt: now, archivedBy: req.user._id, archiveReason: (reason || "").trim() } : action === "restore" ? { archivedAt: null, archivedBy: null, archiveReason: "" } : { deletedAt: now, deletedBy: req.user._id };
      const state = action === "archive" ? { archivedAt: null } : action === "restore" ? { archivedAt: { $ne: null } } : {};
      const result = await QuoraAccount.updateMany({ _id: { $in: ids }, deletedAt: null, ...state }, { $set: updates });
      if (result.modifiedCount !== ids.length) return { code: 409, body: { message: "Some accounts changed during the operation. Refresh to review the current state.", modifiedCount: result.modifiedCount } };
      return { code: 200, body: { message: action === "delete" ? "Accounts removed from view; their history is retained." : `Accounts ${action === "archive" ? "archived" : "restored"}.`, modifiedCount: result.modifiedCount } };
    }, { operation: "archive", source: "manual" });
    if (!locked.started) return res.status(409).json({ message: "Quora verification or another account operation is running. Please try again when it finishes." });
    return res.status(locked.result.code).json(locked.result.body);
  } catch (error) {
    console.error("Quora archive operation failed:", error.message);
    return res.status(503).json({ message: "Could not safely update accounts. Check the Quora verification run and try again." });
  }
};

// ✅ EMPLOYEE / ADMIN — INLINE UPDATE
exports.updateQuoraAccount = async (req, res) => {
  try {
    const fields = ["userId", "name1", "email1", "password1", "name2", "email2", "password2", "profileUrl", "profileUrl2", "status", "profileStatus1", "profileStatus2", "resetBaseline"];
    // Managers and the team change the same fields; nothing else is written.
    const updates = Object.fromEntries(Object.entries(req.body || {}).filter(([key]) => fields.includes(key)));
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Account not found" });
    for (const key of ["userId", "name1", "email1", "password1", "name2", "email2", "password2"]) {
      if (updates[key] !== undefined && (typeof updates[key] !== "string" || updates[key].length > 200)) return res.status(400).json({ message: "Check the account details and try again." });
    }
    for (const key of ["status", "profileStatus1", "profileStatus2"]) {
      if (updates[key] !== undefined && !["working", "suspicious", "not_working"].includes(updates[key])) return res.status(400).json({ message: "Status must be working, suspicious or not working." });
    }
    if (updates.userId !== undefined) {
      updates.userId = String(updates.userId).trim();
      if (!updates.userId) return res.status(400).json({ message: "User ID is required." });
    }
    const resetBaseline = updates.resetBaseline === true;
    delete updates.resetBaseline;
    if (updates.profileUrl !== undefined) {
      const normalized = normalizeQuoraProfileUrl(updates.profileUrl);
      if (!normalized) return res.status(400).json({ message: "Enter a valid HTTPS Quora profile URL." });
      const account = await QuoraAccount.findById(req.params.id);
      if (!account) return res.status(404).json({ message: "Account not found" });
      if (account.baselineCapturedAt && account.profileUrl !== normalized && !resetBaseline) {
        return res.status(409).json({ message: "This account has a baseline. Review it before changing the profile URL." });
      }
      if (account.baselineCapturedAt && account.profileUrl !== normalized && resetBaseline) {
        updates.baselineFollowing = null;
        updates.baselineAnswers = null;
        updates.baselineQuestions = null;
        updates.baselineCapturedAt = null;
        updates.baselineAnswersCount = null;
        updates.baselineLastAnswerDate = null;
      }
      updates.profileUrl = normalized;
    }
    if (updates.profileUrl2 !== undefined) {
      const normalized = updates.profileUrl2 ? normalizeQuoraProfileUrl(updates.profileUrl2) : null;
      if (updates.profileUrl2 && !normalized) return res.status(400).json({ message: "Enter a valid second HTTPS Quora profile URL." });
      const account = await QuoraAccount.findById(req.params.id);
      if (!account) return res.status(404).json({ message: "Account not found" });
      if (account.baseline2CapturedAt && account.profileUrl2 !== normalized && !resetBaseline) return res.status(409).json({ message: "The second profile has a baseline. Review it before changing the URL." });
      if (account.profileUrl2 !== normalized && resetBaseline) Object.assign(updates, { baseline2Following: null, baseline2Answers: null, baseline2Questions: null, baseline2CapturedAt: null });
      updates.profileUrl2 = normalized;
    }
    let updated;
    if (updates.userId !== undefined) {
      const locked = await verificationRunService.runWithLock("quora", async () => {
        if (await QuoraAccount.exists({ userId: updates.userId, _id: { $ne: req.params.id }, ...activeAccount })) return { conflict: true };
        return { account: await QuoraAccount.findOneAndUpdate({ _id: req.params.id, ...activeAccount }, updates, { returnDocument: "after", runValidators: true }) };
      }, { operation: "archive", source: "manual" });
      if (!locked.started) return res.status(409).json({ message: "Quora verification or another account operation is running. Please try again when it finishes." });
      if (locked.result.conflict) return res.status(409).json({ message: "This user ID already has an active Quora account." });
      updated = locked.result.account;
    } else {
      updated = await QuoraAccount.findOneAndUpdate({ _id: req.params.id, ...activeAccount }, updates, { returnDocument: "after", runValidators: true });
    }

    if (!updated) return res.status(404).json({ message: "Account not found" });
    res.json(updated);
  } catch (error) {
    answerError(res, error, "Could not save the Quora account");
  }
};

// ✅ TOGGLE STATUS
exports.toggleQuoraStatus = async (req, res) => {
  try {
    const { status } = req.body || {};
    if (!["working", "suspicious", "not_working"].includes(status)) {
      return res.status(400).json({ message: "Invalid account status" });
    }
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Active account not found" });
    const acc = await QuoraAccount.findOneAndUpdate({ _id: req.params.id, ...activeAccount }, { $set: { status } }, { returnDocument: "after" });
    if (!acc) return res.status(404).json({ message: "Active account not found" });

    res.json(acc);
  } catch {
    res.status(500).json({ message: "Toggle failed" });
  }
};

// ✅ DELETE
exports.deleteQuoraAccount = async (req, res) => {
  req.body = { action: "delete", ids: [req.params.id] };
  return exports.bulkQuoraAccounts(req, res);
};

// Managers only (routes): the file holds every password.
exports.exportQuoraCSV = async (req, res) => {
  try {
    const accounts = await QuoraAccount.find(activeAccount).populate("ownerEmployeeId", "fullName username").lean();
    accounts.sort((a, b) => String(a.userId).localeCompare(String(b.userId), undefined, { numeric: true }));
    const status = (account, number) => account[`profileStatus${number}`] || account.status;
    sendCsv(res, "quora_accounts.csv", [
      ["User ID", (a) => a.userId],
      ["Name 1", (a) => a.name1], ["Email 1", (a) => a.email1], ["Password 1", (a) => a.password1], ["Profile URL 1", (a) => a.profileUrl], ["Status 1", (a) => status(a, 1)],
      ["Name 2", (a) => a.name2], ["Email 2", (a) => a.email2], ["Password 2", (a) => a.password2], ["Profile URL 2", (a) => a.profileUrl2], ["Status 2", (a) => (a.name2 || a.email2 || a.profileUrl2 ? status(a, 2) : "")],
      ["Added by", (a) => personName(a.ownerEmployeeId)], ["Added on", (a) => dateOnly(a.createdAt)],
    ], accounts);
  } catch (error) {
    answerError(res, error, "Could not export Quora accounts");
  }
};
