// Every Glow Hub module is listed here once. The core reads this list to build
// people's access, the sidebar and the admin Modules page.
//
// To add a module: create server/modules/<key>/ and client/src/modules/<key>/,
// add an entry below, and optionally set MONGODB_URI_<KEY> to give it its own
// database. See Docs/hub-phase-0.md.
//
// status: "active" modules can be assigned and opened; "planned" ones are shown
// to admins only, so the roadmap is visible in one place.

const LEVELS = Object.freeze(["view", "edit", "manage"]);

const MODULES = Object.freeze([
  {
    key: "content",
    name: "Content",
    description: "Client orders, services, packages and coupons.",
    status: "active",
    phase: 0,
    // Content shares the core database: accounts and orders already live together.
    dbEnv: "MONGODB_URI_CORE",
    paths: { staff: "/staff", admin: "/admin" },
  },
  {
    key: "ranking",
    name: "Rankings",
    description: "Google and YouTube keyword positions for India and the USA.",
    status: "active",
    phase: 1,
    // Needs its own database: without MONGODB_URI_RANKING the module stays offline.
    dbEnv: "MONGODB_URI_RANKING",
    paths: { staff: "/m/ranking", admin: "/m/ranking" },
  },
  {
    key: "cashbook",
    name: "Cash Book",
    description: "Office cash given, spent and left, with team chat.",
    status: "active",
    phase: 2,
    // Uses the core database (collections cashbook_*) until MONGODB_URI_CASHBOOK is set.
    dbEnv: "MONGODB_URI_CASHBOOK",
    paths: { staff: "/m/cashbook", admin: "/m/cashbook" },
  },
  {
    key: "relay",
    name: "SMM Support",
    description: "SMM order issue requests and follow-ups.",
    status: "active",
    phase: 3,
    // Needs its own database: without MONGODB_URI_RELAY the module stays offline.
    dbEnv: "MONGODB_URI_RELAY",
    paths: { staff: "/m/support", admin: "/m/support" },
  },
  {
    key: "ctr",
    name: "CTR Monitor",
    description: "Reddit, Quora, Instagram and BHW CTR checks.",
    status: "active",
    phase: 4,
    // Needs its own database and CTR_ENCRYPTION_KEY: without them the module stays offline.
    dbEnv: "MONGODB_URI_CTR",
    paths: { staff: "/m/ctr", admin: "/m/ctr" },
  },
  {
    key: "hr",
    name: "HR",
    description: "The hiring process page for candidates, and the billing & service agreement clients fill in.",
    status: "active",
    phase: 5,
    // Needs the HR department's own database: without MONGODB_URI_HR the module stays offline.
    dbEnv: "MONGODB_URI_HR",
    paths: { staff: "/m/hr", admin: "/m/hr" },
  },
  {
    key: "tasks",
    name: "Tasks",
    description: "Who is doing what: tasks, daily reports and month-end reviews.",
    status: "active",
    phase: 6,
    // Needs its own database: without MONGODB_URI_TASKS the module answers "not set up".
    dbEnv: "MONGODB_URI_TASKS",
    paths: { staff: "/m/tasks", admin: "/m/tasks" },
  },
  {
    key: "etf",
    name: "ETF",
    description: "Every team mailbox in one place: client replies, sending and follow-ups.",
    status: "active",
    phase: 7,
    // Needs its own database (MONGODB_URI_ETF) and a Google service account with domain-wide
    // delegation (ETF_SERVICE_ACCOUNT_FILE or ETF_SERVICE_ACCOUNT_JSON): without them the module says what is missing.
    dbEnv: "MONGODB_URI_ETF",
    paths: { staff: "/m/etf", admin: "/m/etf" },
  },
].map((module) => Object.freeze(module)));

const MODULE_KEYS = Object.freeze(MODULES.map((module) => module.key));

const getModule = (key) => MODULES.find((module) => module.key === key) || null;
const activeModules = () => MODULES.filter((module) => module.status === "active");
const isActiveModule = (key) => getModule(key)?.status === "active";

module.exports = { LEVELS, MODULES, MODULE_KEYS, getModule, activeModules, isActiveModule };
