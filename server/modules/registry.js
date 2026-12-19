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
  { key: "ranking", name: "Ranking", description: "Keyword and YouTube ranking tracker.", status: "planned", phase: 1, dbEnv: "MONGODB_URI_RANKING" },
  { key: "cashbook", name: "Cash Book", description: "Office cash entries and balances.", status: "planned", phase: 2, dbEnv: "MONGODB_URI_CASHBOOK" },
  { key: "relay", name: "Relay Desk", description: "SMM order issue requests and follow-ups.", status: "planned", phase: 3, dbEnv: "MONGODB_URI_RELAY" },
  { key: "ctr", name: "CTR Monitor", description: "Reddit, Quora, Instagram and BHW CTR checks.", status: "planned", phase: 4, dbEnv: "MONGODB_URI_CTR" },
  { key: "tasks", name: "Team Tasks", description: "Team task management.", status: "planned", phase: 5, dbEnv: "MONGODB_URI_TASKS" },
  { key: "email", name: "Email", description: "Email dashboard.", status: "planned", phase: 5, dbEnv: "MONGODB_URI_EMAIL" },
].map((module) => Object.freeze(module)));

const MODULE_KEYS = Object.freeze(MODULES.map((module) => module.key));

const getModule = (key) => MODULES.find((module) => module.key === key) || null;
const activeModules = () => MODULES.filter((module) => module.status === "active");
const isActiveModule = (key) => getModule(key)?.status === "active";

module.exports = { LEVELS, MODULES, MODULE_KEYS, getModule, activeModules, isActiveModule };
