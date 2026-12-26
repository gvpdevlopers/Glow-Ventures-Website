const { LEVELS, MODULES, getModule, isActiveModule } = require("../modules/registry");

// Glow Hub access rules, in one place so the server checks and the screens agree.
//
// - Owners (admins with isOwner) open every active module at "manage".
// - Admins always have Content at "manage": its admin tools (services, coupons,
//   packages, people) live there. Other modules must be ticked for them.
// - Staff (stored role "employee") open only the modules ticked for them.
// - Clients use Content's client area through serviceAccess; they have no modules.

const levelRank = (level) => LEVELS.indexOf(level);

const isOwner = (user) => user?.role === "admin" && user?.isOwner === true;

// Staff accounts made before Glow Hub have no module list at all. They keep the
// Content access they always had until the migration script writes their list.
const LEGACY_STAFF_MODULES = Object.freeze([{ key: "content", level: "edit" }]);

const storedModules = (user) => {
  const list = Array.isArray(user?.modules)
    ? user.modules
    : user?.role === "employee" && user?.modules == null ? LEGACY_STAFF_MODULES : [];
  return list.filter((entry) => entry && isActiveModule(entry.key) && levelRank(entry.level) >= 0);
};

/** The modules a person can open, as [{ key, level }], highest level per key. */
const effectiveModules = (user) => {
  if (!user || user.role === "client") return [];
  if (isOwner(user)) {
    return MODULES.filter((module) => module.status === "active").map((module) => ({ key: module.key, level: "manage" }));
  }
  const byKey = new Map();
  for (const entry of storedModules(user)) {
    const current = byKey.get(entry.key);
    if (!current || levelRank(entry.level) > levelRank(current)) byKey.set(entry.key, entry.level);
  }
  if (user.role === "admin") byKey.set("content", "manage");
  return [...byKey].map(([key, level]) => ({ key, level }));
};

const moduleLevel = (user, key) => effectiveModules(user).find((entry) => entry.key === key)?.level || null;

const hasModuleAccess = (user, key, level = "view") => {
  const granted = moduleLevel(user, key);
  return Boolean(granted) && levelRank(granted) >= levelRank(level);
};

/** Module details for the hub screens: name, level and where to open it. */
const describeModules = (user) => effectiveModules(user).map(({ key, level }) => {
  const module = getModule(key);
  // Staff below Manage open Content on its order list: the overview of company figures is for managers.
  const path = user.role === "admin" ? module.paths?.admin
    : key === "content" && levelRank(level) < levelRank("manage") ? "/staff/orders" : module.paths?.staff;
  return { key, level, name: module.name, description: module.description, path: path || `/m/${key}` };
});

const accessError = (message) => Object.assign(new Error(message), { statusCode: 400 });

/**
 * Validates a module list sent by an admin screen. Returns a clean
 * [{ key, level }] or throws with statusCode 400.
 */
const validateModuleAssignments = (input, role) => {
  if (!Array.isArray(input)) throw accessError("Modules must be a list.");
  if (role === "client" && input.length > 0) throw accessError("Clients use service access, not modules.");
  if (input.length > MODULES.length) throw accessError("Too many modules.");
  const seen = new Set();
  return input.map((entry) => {
    const key = typeof entry?.key === "string" ? entry.key : "";
    const level = typeof entry?.level === "string" ? entry.level : "";
    if (!getModule(key)) throw accessError(`Unknown module: ${key || "(blank)"}.`);
    if (!isActiveModule(key)) throw accessError(`${getModule(key).name} is not available yet.`);
    if (levelRank(level) < 0) throw accessError(`Choose view, edit or manage for ${getModule(key).name}.`);
    if (seen.has(key)) throw accessError(`${getModule(key).name} is listed twice.`);
    seen.add(key);
    return { key, level };
  });
};

module.exports = {
  levelRank,
  isOwner,
  effectiveModules,
  moduleLevel,
  hasModuleAccess,
  describeModules,
  validateModuleAssignments,
};
