// CTR Monitor module for Glow Hub (Phase 4). The hub mounts createCtrRouter()
// at /api/m/ctr behind its login and module check (server/server.js), so every
// request has a signed-in person with CTR at view or more, and every change has
// edit or more. Routes keep the old app's paths without the /api prefix.
//
// Levels: manage = CTR admin (all accounts, dashboards, verification runs),
// edit = CTR employee (daily tasks, adds and edits accounts), view = reads
// lists with platform passwords hidden, and cannot export.
//
// Scheduled checks (Reddit, Quora, Instagram at 23:00 IST) and recovery of
// interrupted runs live in the worker, server/workers/ctr.js, never here.
const express = require("express");
const { rejectUnsafeKeys } = require("../../middleware/security");
const mongoose = require("./db/mongoose");
const { setEncryptionKey, hasEncryptionKey, setPlainStorage } = require("./utils/secretFields");
const { createPeopleMirror, createSharedPeople } = require("./people");

// CTR_SHARED_DB=true: the hub and the old CTR app use one database. The hub then
// links each person to a CTR login instead of copying people in, stores
// platform passwords as the old app does (plain text), and leaves the
// scheduled checks to the old app. See createSharedPeople in ./people.js.
const isSharedDatabase = () => /^(1|true|yes)$/i.test(String(process.env.CTR_SHARED_DB || "").trim());

const SECRET_KEYS = new Set(["password", "password1", "password2", "devPlatformPasswordEncrypted"]);

/** A copy of a JSON body with every platform password emptied. */
function withoutPasswords(body) {
  return JSON.parse(JSON.stringify(body ?? null), (key, value) => (SECRET_KEYS.has(key) && value ? "" : value));
}

const databaseReady = (req, res, next) => {
  if (!isSharedDatabase() && !hasEncryptionKey()) return res.status(503).json({ message: "CTR Monitor is not set up yet: its encryption key is missing." });
  if (mongoose.connection.readyState !== 1) return res.status(503).json({ message: "The CTR Monitor database is unavailable. Try again shortly." });
  next();
};

/**
 * @param listPeople  async () => active hub staff accounts
 * @param levelOf     (hubUser) => "view" | "edit" | "manage" | null
 */
function defaultPeople({ listPeople, findPerson, levelOf }) {
  if (!isSharedDatabase()) return createPeopleMirror({ listPeople, levelOf });
  const bcrypt = require("bcryptjs");
  const { unusablePassword } = require("../../utils/invites");
  return createSharedPeople({ findPerson, levelOf, hashPassword: (text) => bcrypt.hash(text, 10), randomPassword: unusablePassword });
}

/**
 * @param findPerson  async (id) => one hub account (shared database only)
 */
function createCtrRouter({ listPeople, findPerson, levelOf, people = defaultPeople({ listPeople, findPerson, levelOf }) }) {
  const router = express.Router();
  router.use(express.json({ limit: "1mb" }), rejectUnsafeKeys);
  router.get("/health", (_req, res) => res.json({
    database: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    encryption: isSharedDatabase() ? "shared database: stored as the old app stores them" : hasEncryptionKey() ? "ready" : "missing key",
  }));
  router.use(databaseReady);

  // From here on req.user is the person's CTR record; the hub account stays on req.hubUser.
  router.use(async (req, res, next) => {
    try {
      req.hubUser = req.user;
      req.user = await people.current(req.user);
      await people.refresh();
      next();
    } catch (error) { next(error); }
  });

  // View-only people never receive platform passwords, and cannot download them.
  router.use((req, res, next) => {
    if (req.user.level !== "view") return next();
    if (/\/export\/csv\/?$/.test(req.path)) return res.status(403).json({ message: "Exports need edit access to CTR Monitor." });
    const json = res.json.bind(res);
    res.json = (body) => json(withoutPasswords(body));
    next();
  });

  router.get("/me", (req, res) => res.json({ user: { _id: String(req.user._id), fullName: req.user.fullName, role: req.user.role, level: req.user.level } }));

  router.use("/admin", require("./routes/adminRoutes"));
  router.use("/platform-accounts", require("./routes/platformAccountRoutes"));
  router.use("/platform-tasks", require("./routes/platformTaskRoutes"));
  router.use("/instagram-accounts", require("./routes/instagramAccountRoutes"));
  router.use("/reddit-accounts", require("./routes/redditAccountRoutes"));
  router.use("/quora-accounts", require("./routes/quoraAccountRoutes"));
  router.use("/bhw-accounts", require("./routes/bhwAccountRoutes"));
  router.use("/keywords", require("./routes/keywordRoutes"));
  router.use("/task-executions", require("./routes/taskExecutionRoutes"));
  router.use("/ctr", require("./routes/ctr.routes"));
  router.use("/reddit", require("./routes/reddit.routes"));
  router.use("/admin/reddit", require("./routes/admin.reddit.routes"));
  router.use("/admin/instagram", require("./routes/adminInstagram.routes"));
  router.use("/admin", require("./routes/adminQuora.routes"));
  router.use("/admin/quora/dashboard", require("./routes/admin.quora.dashboard"));
  router.use("/admin/bhw", require("./routes/bhwCTR.routes"));

  router.use((req, res) => res.status(404).json({ message: "Not found" }));
  router.use((error, req, res, _next) => {
    console.error("CTR Monitor error:", error.message);
    res.status(500).json({ message: "Something went wrong in CTR Monitor." });
  });
  return router;
}

/**
 * Connects CTR's own database. Returns false (and the module stays offline)
 * when the encryption key is missing or the database cannot be reached.
 * With retryMs, a failed connection is tried again every retryMs until it
 * works, so a slow or briefly unreachable Atlas cluster does not need an API
 * restart; requests get 503 until then. Atlas's first connection (DNS, TLS,
 * finding the replica set) can take more than 5 seconds, hence 15.
 */
async function connectCtr(uri, { encryptionKey = process.env.CTR_ENCRYPTION_KEY, retryMs = 0 } = {}) {
  const shared = isSharedDatabase();
  setPlainStorage(shared);
  if (shared) {
    setEncryptionKey(encryptionKey);
    console.log("CTR Monitor: shared database with the old CTR app; people are linked to CTR logins.");
  } else if (!setEncryptionKey(encryptionKey)) {
    console.warn("CTR Monitor: CTR_ENCRYPTION_KEY is not set; the module stays offline.");
    return false;
  }
  for (let attempt = 1; ; attempt += 1) {
    try {
      await mongoose.connect(uri, { autoIndex: false, serverSelectionTimeoutMS: 15000 });
      if (attempt > 1) console.log(`CTR Monitor: database connected (try ${attempt}).`);
      return true;
    } catch (error) {
      // The first failure in full, then a short line every 10th try, so the log stays readable.
      if (attempt === 1) console.error("CTR Monitor: could not start:", error.message);
      else if (attempt % 10 === 0) console.error(`CTR Monitor: still cannot reach the database (try ${attempt}).`);
      if (!retryMs) return false;
      if (attempt === 1) console.error(`CTR Monitor: trying again every ${Math.round(retryMs / 1000)} seconds.`);
      await new Promise((resolve) => setTimeout(resolve, retryMs).unref());
    }
  }
}

/** Starts the scheduled checks. Only the worker calls this. */
function startCtrSchedulers() {
  require("./cron/redditCTR.cron").startRedditCTRCron();
  require("./cron/quoraCTR.cron").startQuoraCTRCron();
  require("./cron/instagramCTR.cron").startInstagramCTRCron();
  require("./services/verificationRecovery.service").startVerificationRecovery();
  // BHW checks need the separate Selenium worker and were switched off in the
  // old app too; see Docs/hub-phase-4.md.
}

module.exports = { createCtrRouter, connectCtr, startCtrSchedulers, withoutPasswords, isSharedDatabase, mongoose };
