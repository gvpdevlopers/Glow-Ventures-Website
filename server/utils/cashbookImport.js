// Moving the old Cash Book (data.json) into Glow Hub. Pure functions, so the
// script (scripts/importCashbook.js) and the tests share them.
//
// 1. proposeAccountMap: each old Cash Book login is matched to a hub account by
//    username, then by exact name. The owner reviews the result in a JSON file.
// 2. convertCashbook: entries, chat and team titles are rewritten to point at
//    hub accounts. Old passwords, salts and sessions are never copied.

const LEVEL_RANK = { view: 0, edit: 1, manage: 2 };
const ACTIONS = Object.freeze(["match", "invite", "skip"]);
const USERNAME_PATTERN = /^[a-z0-9._-]{3,24}$/;

const norm = (value) => String(value || "").trim().toLowerCase();
const levelFor = (account) => (account?.role === "admin" ? "manage" : "edit");

/** Reads data.json's content and checks it has the expected shape. */
function readCashbookData(json) {
  const data = typeof json === "string" ? JSON.parse(json) : json;
  if (!data || typeof data !== "object") throw new Error("data.json is not a Cash Book file.");
  for (const key of ["accounts", "txns", "chat"]) {
    if (data[key] != null && (typeof data[key] !== "object" || Array.isArray(data[key]))) throw new Error(`data.json: "${key}" must be an object.`);
  }
  return { accounts: data.accounts || {}, txns: data.txns || {}, chat: data.chat || {} };
}

/**
 * Proposes how each old login maps to a hub account.
 * @param accounts  data.accounts from the old file
 * @param hubUsers  hub accounts: { _id, name, username, email, role, isActive }
 */
function proposeAccountMap(accounts, hubUsers) {
  const staffUsers = hubUsers.filter((user) => user.role !== "client");
  const byUsername = new Map(staffUsers.filter((user) => user.username).map((user) => [norm(user.username), user]));
  const byName = new Map();
  for (const user of staffUsers) {
    const key = norm(user.name);
    byName.set(key, byName.has(key) ? null : user); // null = two people share the name
  }

  return Object.values(accounts)
    .filter((account) => account && account.username)
    .sort((a, b) => (a.role === "admin" ? -1 : b.role === "admin" ? 1 : String(a.name).localeCompare(String(b.name))))
    .map((account) => {
      const username = norm(account.username);
      let user = byUsername.get(username) || null;
      let matchedBy = user ? "username" : null;
      if (!user && byName.get(norm(account.name))) {
        user = byName.get(norm(account.name));
        matchedBy = "name";
      }
      return {
        cashbookUsername: username,
        cashbookName: account.name || username,
        cashbookRole: account.role === "admin" ? "Boss" : account.title || "Team member",
        level: levelFor(account),
        action: user ? "match" : "invite",
        hubUserId: user ? String(user._id) : null,
        hubName: user ? user.name : null,
        hubLogin: user ? user.username || user.email || null : null,
        hubActive: user ? user.isActive !== false : null,
        matchedBy,
        // For "invite": the new hub account's login. Change it if it is taken.
        newUsername: user ? null : username,
      };
    });
}

/** Checks a reviewed map. Returns a list of problems (empty when it is ready). */
function checkAccountMap(map, hubUsers) {
  const problems = [];
  if (!Array.isArray(map)) return ["The map must be a list."];
  const ids = new Map(hubUsers.map((user) => [String(user._id), user]));
  const takenUsernames = new Set(hubUsers.filter((user) => user.username).map((user) => norm(user.username)));
  const seenTargets = new Set();
  const seenSources = new Set();
  for (const entry of map) {
    const label = entry?.cashbookUsername || "(no username)";
    if (seenSources.has(label)) problems.push(`${label}: listed twice.`);
    seenSources.add(label);
    if (!ACTIONS.includes(entry?.action)) { problems.push(`${label}: action must be match, invite or skip.`); continue; }
    if (!(entry.level in LEVEL_RANK)) problems.push(`${label}: level must be view, edit or manage.`);
    if (entry.action === "match") {
      const user = ids.get(String(entry.hubUserId));
      if (!user) problems.push(`${label}: hub account ${entry.hubUserId} not found.`);
      else if (user.role === "client") problems.push(`${label}: ${user.name} is a client account; clients cannot have modules.`);
      if (seenTargets.has(String(entry.hubUserId))) problems.push(`${label}: hub account ${entry.hubUserId} is used twice.`);
      seenTargets.add(String(entry.hubUserId));
    }
    if (entry.action === "invite") {
      const username = norm(entry.newUsername);
      if (!USERNAME_PATTERN.test(username)) problems.push(`${label}: newUsername must be 3–24 letters, numbers, . _ or -.`);
      else if (takenUsernames.has(username)) problems.push(`${label}: hub username "${username}" is taken. Match to that account or pick another newUsername.`);
      takenUsernames.add(username);
    }
  }
  return problems;
}

/**
 * The module list to store for a matched person: their current access plus
 * Cash Book at the given level (never lowering a level they already have).
 */
function modulesWithCashbook(user, level) {
  const current = Array.isArray(user.modules)
    ? user.modules.map((entry) => ({ key: entry.key, level: entry.level }))
    : user.role === "employee" ? [{ key: "content", level: "edit" }] : []; // see LEGACY_STAFF_MODULES
  const existing = current.find((entry) => entry.key === "cashbook");
  if (existing) {
    if (LEVEL_RANK[level] > LEVEL_RANK[existing.level]) existing.level = level;
    return current;
  }
  return [...current, { key: "cashbook", level }];
}

/**
 * Rewrites the old data for the hub.
 * @param data      readCashbookData() result
 * @param people    { [cashbookUsername]: { id, name } } for matched and invited people
 * @returns { txns, chat, profiles } as documents with _id, plus warnings
 */
function convertCashbook(data, people, map = []) {
  const warnings = [];
  const idFor = (username) => people[norm(username)]?.id || null;
  const nameMap = new Map();
  for (const account of Object.values(data.accounts)) {
    const person = people[norm(account.username)];
    if (person && account.name && person.name && account.name !== person.name) nameMap.set(account.name, person.name);
  }
  const renamed = (name) => (nameMap.has(name) ? nameMap.get(name) : name);

  const txns = Object.entries(data.txns).map(([id, txn]) => {
    const doc = { ...txn, _id: id };
    if (doc.createdBy && idFor(doc.createdBy)) doc.createdBy = idFor(doc.createdBy);
    else if (doc.createdBy && doc.createdBy !== "demo") warnings.push(`Entry ${id}: "${doc.createdBy}" has no hub account; only the Boss can change it.`);
    if (doc.holder) doc.holder = renamed(doc.holder);
    for (const key of ["approvedBy", "deletedBy"]) if (typeof doc[key] === "string") doc[key] = renamed(doc[key]);
    if (Array.isArray(doc.history)) doc.history = doc.history.map((step) => (step && typeof step.by === "string" ? { ...step, by: renamed(step.by) } : step));
    return doc;
  });

  const chat = Object.entries(data.chat).map(([id, message]) => {
    const doc = { ...message, _id: id };
    if (doc.from && idFor(doc.from)) doc.from = idFor(doc.from);
    if (doc.name) doc.name = renamed(doc.name);
    return doc;
  });

  const profiles = [];
  for (const entry of map) {
    const account = data.accounts[entry.cashbookUsername];
    const id = idFor(entry.cashbookUsername);
    if (id && account?.role !== "admin" && account?.title) profiles.push({ _id: id, title: String(account.title).slice(0, 40) });
  }

  return { txns, chat, profiles, warnings, renamed: [...nameMap].map(([from, to]) => ({ from, to })) };
}

module.exports = { ACTIONS, readCashbookData, proposeAccountMap, checkAccountMap, modulesWithCashbook, convertCashbook };
