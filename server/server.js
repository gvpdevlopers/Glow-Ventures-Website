const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
dotenv.config({
  path: process.env.ENV_FILE || ".env",
});

const authRoutes = require("./routes/authRoutes");
const serviceRoutes = require("./routes/serviceRoutes");
const orderRoutes = require("./routes/orderRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const codRoutes = require("./routes/codRoutes");
const adminUserRoutes = require("./routes/adminUserRoutes");
const contactSubmissionRoutes = require("./routes/contactSubmissionRoutes");
const couponRoutes = require("./routes/couponRoutes");
const draftRoutes = require("./routes/draftRoutes");
const packageRoutes = require("./routes/packageRoutes");
const hubRoutes = require("./routes/hubRoutes");
const protect = require("./middleware/auth");
const requireModule = require("./middleware/requireModule");
const { securityHeaders, rejectUnsafeKeys, apiNotFound, errorHandler } = require("./middleware/security");
const { hasModuleAccess } = require("./utils/moduleAccess");
const { moduleUri, ownsDatabase } = require("./db/connections");
const { isAllowedOrigin } = require("./utils/authSession");
const { activateDueScheduledServices } = require("./controllers/orderController");

const connectDB = require("./config/db");
const { reportSettings, health, closeGracefully } = require("./utils/runtime");

// Say what is missing or weak before anyone signs in. A production start with
// no database or no JWT_SECRET stops here instead of failing on every request.
if (!reportSettings()) {
  console.error("Settings: fix the errors above, then start the API again.");
  process.exit(1);
}

connectDB();

const app = express();

app.disable("x-powered-by");
// Rate limits key on the visitor's address. Behind a reverse proxy on the same
// machine (nginx), "loopback" trusts only that proxy's X-Forwarded-For, so each
// visitor keeps their own limit. Set TRUST_PROXY for other proxy layouts, or
// "false" to ignore forwarded addresses entirely.
const parseTrustProxy = (value) => {
  if (value === undefined || value === "") return "loopback";
  if (["false", "0", "off"].includes(value.toLowerCase())) return false;
  if (/^\d+$/.test(value)) return Number(value);
  return value;
};
app.set("trust proxy", parseTrustProxy(process.env.TRUST_PROXY));
app.use(securityHeaders);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || isAllowedOrigin(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Origin is not allowed by CORS."));
    },
    credentials: true,
  })
);

// Ranking module (Phase 1). Mounted before the global JSON parser because it
// accepts larger pasted grids (1 MB). The module is ES modules, so it loads
// asynchronously; requests that arrive before it is ready get a 503.
let rankingRouter = null;
void (async () => {
  const ranking = await import("./modules/ranking/index.js");
  rankingRouter = ranking.createRankingRouter({
    canManage: (req) => hasModuleAccess(req.user, "ranking", "manage"),
  });
  if (ownsDatabase("ranking")) await ranking.connectRanking(moduleUri("ranking"));
  else console.warn("Ranking: MONGODB_URI_RANKING is not set; the module stays offline.");
})().catch((error) => console.error("Ranking module failed to load:", error.message));
// A module without its own database setting answers the way HR and Team Tasks do, so the hub can
// show one "not set up" screen for every module (client: components/dash ModuleState).
const requireSetup = (key, name, setting) => (req, res, next) => {
  if (ownsDatabase(key)) return next();
  const message = `${name} is not set up yet: its database is missing. Ask the admin to add ${setting} on the server.`;
  return res.status(503).json({ success: false, message, error: message });
};
app.use("/api/m/ranking", protect, requireModule("ranking"), requireSetup("ranking", "Rankings", "MONGODB_URI_RANKING"), (req, res, next) =>
  rankingRouter ? rankingRouter(req, res, next) : res.status(503).json({ error: "Ranking is starting. Try again shortly." }));

// SMM Support module (Phase 3). ES modules, so it loads asynchronously like Ranking.
// SMMQuality's webhook only acknowledges and needs no login.
let relayRouter = null;
void (async () => {
  const relay = await import("./modules/relay/index.js");
  const User = require("./models/User");
  const { moduleLevel } = require("./utils/moduleAccess");
  relayRouter = relay.createRelayRouter({
    listPeople: () => User.find({ role: { $in: ["admin", "employee"] }, isActive: true })
      .select("_id name username email role isOwner modules").lean(),
    levelOf: (user) => moduleLevel(user, "relay"),
  });
  if (ownsDatabase("relay")) await relay.connectRelay(moduleUri("relay"));
  else console.warn("SMM Support: MONGODB_URI_RELAY is not set; the module stays offline.");
})().catch((error) => console.error("SMM Support module failed to load:", error.message));
app.post("/api/m/support/webhooks/smmquality", (req, res) =>
  res.json({ success: true, received: true, receivedAt: new Date().toISOString() }));
app.use("/api/m/support", protect, requireModule("relay"), requireSetup("relay", "SMM Support", "MONGODB_URI_RELAY"), (req, res, next) =>
  relayRouter ? relayRouter(req, res, next) : res.status(503).json({ error: "SMM Support is starting. Try again shortly." }));

// Cash Book module (Phase 2). Uses MONGODB_URI_CASHBOOK when set, otherwise the
// core database (its collections are named cashbook_*). People come from hub accounts.
{
  const { createCashbookRouter } = require("./modules/cashbook");
  const { createMongoStore } = require("./modules/cashbook/store");
  const { getModuleConnection } = require("./db/connections");
  const User = require("./models/User");
  const cashbookRouter = createCashbookRouter({
    store: createMongoStore(() => getModuleConnection("cashbook")),
    listPeople: () => User.find({ role: { $in: ["admin", "employee"] }, isActive: true })
      .select("_id name username email role isOwner modules").lean(),
  });
  app.use("/api/m/cashbook", protect, requireModule("cashbook"), cashbookRouter);
}

// CTR Monitor module (Phase 4). Needs its own database (MONGODB_URI_CTR) and
// CTR_ENCRYPTION_KEY for platform passwords; without either it stays offline.
// Its scheduled checks run in workers/ctr.js, not in the API.
{
  const ctr = require("./modules/ctr");
  const User = require("./models/User");
  const { moduleLevel } = require("./utils/moduleAccess");
  const ctrRouter = ctr.createCtrRouter({
    listPeople: () => User.find({ role: { $in: ["admin", "employee"] }, isActive: true })
      .select("_id name username email role isOwner modules").lean(),
    findPerson: (id) => User.findById(id).select("_id name username email").lean(),
    levelOf: (user) => moduleLevel(user, "ctr"),
  });
  if (ownsDatabase("ctr")) void ctr.connectCtr(moduleUri("ctr"), { retryMs: 30000 });
  else console.warn("CTR Monitor: MONGODB_URI_CTR is not set; the module stays offline.");
  app.use("/api/m/ctr", protect, requireModule("ctr"), requireSetup("ctr", "CTR Monitor", "MONGODB_URI_CTR"), ctrRouter);
}

// HR module. Needs the HR department's own database (MONGODB_URI_HR): without it
// the module answers "not set up". The hiring process page and the Billing &
// Service Agreement form are public: HR shares their links with candidates and
// clients, who use them on the website without logging in. Billing responses are
// also copied to a Google Sheet once HR connects one.
{
  const hr = require("./modules/hr");
  const { createMongoStore } = require("./modules/hr/store");
  const { createSheetBackup } = require("./modules/hr/sheetBackup");
  const { getModuleConnection } = require("./db/connections");
  const { logActivity } = require("./utils/activity");
  const { moduleLevel } = require("./utils/moduleAccess");
  const rateLimit = require("./middleware/rateLimit");
  if (!ownsDatabase("hr")) console.warn("HR: MONGODB_URI_HR is not set; the module stays offline.");
  const store = createMongoStore(() => (ownsDatabase("hr") ? getModuleConnection("hr") : null));
  const backup = createSheetBackup({ store });
  app.use("/api/m/hr/public/hiring-process", hr.publicHiringProcess(store));
  app.use("/api/m/hr/public/billing-agreement", hr.publicBillingAgreement(store, {
    backup,
    limit: rateLimit({ name: "billing-form", limit: 12, message: "Too many attempts from this connection. Please try again in an hour, or contact us." }),
  }));
  app.use("/api/m/hr", protect, requireModule("hr"),
    hr.createHrRouter({ store, logActivity, backup, levelOf: (user) => moduleLevel(user, "hr") }));
}

// Team Tasks. Needs its own database (MONGODB_URI_TASKS): without it the module
// answers "not set up". Everyone with the module sends their own reports, so the
// router checks each action's level itself (modules/tasks/rules.js).
{
  const { createTasksRouter } = require("./modules/tasks");
  const { createMongoStore } = require("./modules/tasks/store");
  const { getModuleConnection } = require("./db/connections");
  const { logActivity } = require("./utils/activity");
  const { moduleLevel } = require("./utils/moduleAccess");
  const User = require("./models/User");
  if (!ownsDatabase("tasks")) console.warn("Team Tasks: MONGODB_URI_TASKS is not set; the module stays offline.");
  const store = createMongoStore(() => (ownsDatabase("tasks") ? getModuleConnection("tasks") : null));
  app.use("/api/m/tasks", protect, requireModule("tasks", "view"), createTasksRouter({
    store, logActivity, levelOf: (user) => moduleLevel(user, "tasks"),
    listPeople: () => User.find({ role: { $in: ["admin", "employee"] }, isActive: true })
      .select("_id name username email role isOwner modules").lean(),
  }));
}

// ETF (Email Task Force): the team's Google Workspace mailboxes. Needs its own database
// (MONGODB_URI_ETF) and a service account key with domain-wide delegation
// (ETF_SERVICE_ACCOUNT_FILE or ETF_SERVICE_ACCOUNT_JSON); without them it says what is missing.
{
  const { createEtfRouter } = require("./modules/etf");
  const { createMongoStore } = require("./modules/etf/store");
  const { loadServiceAccount, createGmail } = require("./modules/etf/google");
  const { getModuleConnection } = require("./db/connections");
  const { logActivity } = require("./utils/activity");
  const { moduleLevel } = require("./utils/moduleAccess");
  if (!ownsDatabase("etf")) console.warn("ETF: MONGODB_URI_ETF is not set; the module stays offline.");
  let setup;
  const google = () => {
    if (setup) return setup;
    try {
      const key = loadServiceAccount();
      setup = key
        ? { configured: true, clientEmail: key.client_email, clientId: key.client_id || "", gmail: createGmail(key) }
        : { configured: false, problem: "Google isn't connected yet: the service account key is missing on the server." };
    } catch (error) {
      console.error("ETF: the service account key could not be read:", error.message);
      setup = { configured: false, problem: "The service account key on the server can't be read. Ask the admin to check it." };
    }
    return setup;
  };
  const store = createMongoStore(() => (ownsDatabase("etf") ? getModuleConnection("etf") : null));
  const sync = require("./modules/etf/sync").createSync({ store, google });
  app.use("/api/m/etf", protect, requireModule("etf", "view"),
    createEtfRouter({ store, google, sync, logActivity, levelOf: (user) => moduleLevel(user, "etf"),
      listPeople: () => require("./models/User").find({ role: { $in: ["admin", "employee"] }, isActive: true })
        .select("_id name username role isOwner modules").lean() }));
  // New mail is checked every ETF_SYNC_MINUTES (2 by default) while the key and database are set.
  // ETF_SYNC=off stops it, for a second server sharing the same database.
  const minutes = Math.max(1, Number(process.env.ETF_SYNC_MINUTES) || 2);
  if (process.env.ETF_SYNC !== "off" && process.env.NODE_ENV !== "test" && ownsDatabase("etf")) {
    const tick = () => { if (google().configured) sync.syncAll().catch((error) => console.error("ETF sync:", error.message)); };
    setTimeout(tick, 20000).unref();
    setInterval(tick, minutes * 60000).unref();
  }
}

// Signature verification must receive the exact bytes sent by Razorpay.
app.post("/api/payments/razorpay/webhook", express.raw({ type: "application/json" }),
  require("./controllers/paymentController").razorpayWebhook);
app.use(express.json({ limit: "100kb" }));
app.use(rejectUnsafeKeys);

app.get("/api/health", health());

app.use("/api/auth", authRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/cod", codRoutes);
app.use("/api/users", adminUserRoutes);
app.use("/api/contact-submissions", contactSubmissionRoutes);
app.use("/api/coupons", couponRoutes);
app.use("/api/drafts", draftRoutes);
app.use("/api/packages", packageRoutes);

// Glow Hub core: people's modules, module overview and activity log.
// Module APIs mount as: app.use("/api/m/<key>", protect, requireModule("<key>"), routes)
// (see Ranking above).
app.use("/api/hub", hubRoutes);

app.use("/api", apiNotFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log(`Glow Ventures API running on port ${PORT}`);

  if (process.env.ENABLE_SCHEDULED_ACTIVATION !== "false") {
    const activateScheduled = () =>
      activateDueScheduledServices().catch((error) => {
        console.error("Scheduled service activation failed:", error.message);
      });

    activateScheduled();
    setInterval(activateScheduled, 60 * 1000).unref();
  } else {
    console.log("Scheduled activation disabled for this instance.");
  }
});

// Deploys and restarts let open requests finish and close the databases first.
closeGracefully(server);
