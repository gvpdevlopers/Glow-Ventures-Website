// Moving the old CTR Monitor database into Glow Hub. Pure functions, shared by
// scripts/importCtr.js and the tests.
//
// 1. proposeCtrMap: each old CTR account is matched to a hub account by email,
//    then login, then exact name. Inactive accounts default to "skip". The
//    owner reviews the result in a JSON file.
// 2. convertCtr: every reference to an old CTR account is pointed at the hub
//    account, and platform passwords are encrypted. Old CTR passwords and
//    sign-in data are never copied.

const { LEVEL_RANK } = require("./moduleGrant");

const ACTIONS = Object.freeze(["match", "invite", "skip"]);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const norm = (value) => String(value || "").trim().toLowerCase();

// Platform passwords per old collection, encrypted on the way in.
const SECRET_FIELDS = Object.freeze({
  bhwaccounts: ["password"],
  instagramaccounts: ["password"],
  redditaccounts: ["password1", "password2"],
  quoraaccounts: ["password1", "password2"],
});
// A development-only copy of a platform password the old app kept in plain text.
const DROPPED_FIELDS = Object.freeze({ platformaccounts: ["devPlatformPasswordEncrypted"] });

const levelFor = (account) => (account.role === "admin" ? "manage" : "edit");

/**
 * @param oldUsers  CTR's users: { _id, fullName, username, email, role, isActive }
 * @param hubUsers  hub accounts: { _id, name, email, username, role, isActive }
 */
function proposeCtrMap(oldUsers, hubUsers) {
  const staff = hubUsers.filter((user) => user.role !== "client");
  const unique = (pairs) => {
    const map = new Map();
    for (const [key, user] of pairs) if (key) map.set(key, map.has(key) ? null : user);
    return map;
  };
  const byEmail = unique(staff.map((user) => [norm(user.email), user]));
  const byLogin = unique(staff.flatMap((user) => [[norm(user.username), user], [norm(user.email), user]]));
  const byName = unique(staff.map((user) => [norm(user.name), user]));

  return oldUsers
    .slice()
    .sort((a, b) => String(a.fullName).localeCompare(String(b.fullName)))
    .map((account) => {
      let user = null;
      let matchedBy = null;
      for (const [by, map, key] of [["email", byEmail, norm(account.email)], ["login", byLogin, norm(account.username)], ["name", byName, norm(account.fullName)]]) {
        if (key && map.get(key)) { user = map.get(key); matchedBy = by; break; }
      }
      const inactive = account.isActive === false;
      return {
        ctrId: String(account._id),
        ctrName: account.fullName,
        ctrLogin: account.username || "",
        ctrEmail: norm(account.email),
        ctrRole: account.role,
        inactiveInCtr: inactive,
        action: inactive ? "skip" : user ? "match" : "invite",
        level: levelFor(account),
        hubUserId: user ? String(user._id) : null,
        hubName: user ? user.name : null,
        hubLogin: user ? user.email || user.username || null : null,
        matchedBy,
      };
    });
}

/** Checks a reviewed map. Returns a list of problems (empty when it is ready). */
function checkCtrMap(map, hubUsers) {
  if (!Array.isArray(map)) return ["The map must be a list."];
  const problems = [];
  const byId = new Map(hubUsers.map((user) => [String(user._id), user]));
  const emails = new Set(hubUsers.filter((user) => user.email).map((user) => norm(user.email)));
  const targets = new Set();
  const sources = new Set();
  for (const entry of map) {
    const label = entry?.ctrLogin || entry?.ctrId || "(unknown)";
    if (sources.has(entry?.ctrId)) problems.push(`${label}: listed twice.`);
    sources.add(entry?.ctrId);
    if (!ACTIONS.includes(entry?.action)) { problems.push(`${label}: action must be match, invite or skip.`); continue; }
    if (entry.action === "skip") continue;
    if (!(entry.level in LEVEL_RANK)) problems.push(`${label}: level must be view, edit or manage.`);
    if (entry.action === "match") {
      const user = byId.get(String(entry.hubUserId));
      if (!user) problems.push(`${label}: hub account ${entry.hubUserId} not found.`);
      else if (user.role === "client") problems.push(`${label}: ${user.name} is a client account; clients cannot have modules.`);
      if (targets.has(String(entry.hubUserId))) problems.push(`${label}: hub account ${entry.hubUserId} is used twice.`);
      targets.add(String(entry.hubUserId));
    } else {
      if (!EMAIL.test(entry.ctrEmail || "")) problems.push(`${label}: an invite needs a valid ctrEmail (old CTR accounts often have none: add one, or match or skip).`);
      else if (emails.has(norm(entry.ctrEmail))) problems.push(`${label}: a hub account already uses ${entry.ctrEmail}. Match to it instead.`);
      emails.add(norm(entry.ctrEmail));
    }
  }
  return problems;
}

const isObjectId = (value) => value && typeof value === "object" && value._bsontype === "ObjectId";

/** A deep copy of value with every ObjectId found in ids replaced by its new one. */
function remapIds(value, ids, ObjectId) {
  if (isObjectId(value)) {
    const next = ids.get(value.toHexString());
    return next ? new ObjectId(next) : value;
  }
  if (Array.isArray(value)) return value.map((item) => remapIds(item, ids, ObjectId));
  if (value && typeof value === "object" && !(value instanceof Date) && !Buffer.isBuffer(value) && !value._bsontype) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, remapIds(item, ids, ObjectId)]));
  }
  return value;
}

/**
 * Rewrites the old CTR documents for the hub.
 * @param collections  { [name]: documents } from the old database, without users
 * @param ids          Map of old account id (hex) -> hub account id (hex)
 * @param encrypt      (plain) => stored value (utils/secretFields encryptSecret)
 * @param ObjectId     the driver's ObjectId class
 */
function convertCtr(collections, { ids, encrypt, ObjectId }) {
  const out = {};
  const counts = { encrypted: 0, dropped: 0 };
  for (const [name, docs] of Object.entries(collections)) {
    out[name] = docs.map((doc) => {
      const copy = remapIds(doc, ids, ObjectId);
      for (const field of SECRET_FIELDS[name] || []) {
        if (typeof copy[field] === "string" && copy[field]) { copy[field] = encrypt(copy[field]); counts.encrypted++; }
      }
      for (const field of DROPPED_FIELDS[name] || []) {
        if (copy[field] != null) { copy[field] = null; counts.dropped++; }
      }
      return copy;
    });
  }
  return { collections: out, counts };
}

/** CTR's people records for the new database (models/User.js in the module). */
function ctrPeople(map, oldUsers, people) {
  const byId = new Map(oldUsers.map((user) => [String(user._id), user]));
  const now = new Date();
  return map.map((entry) => {
    const old = byId.get(entry.ctrId) || {};
    const person = people[entry.ctrId];
    if (entry.action === "skip" || !person) {
      // Kept so their past work keeps its name; they cannot sign in to CTR.
      return { _id: old._id, fullName: old.fullName || entry.ctrName || "Former member", username: old.username || "", email: old.email || "", role: old.role === "admin" ? "admin" : "employee", level: null, isActive: false, hubAccount: false, createdAt: old.createdAt || now, updatedAt: now };
    }
    return { _id: person.id, fullName: person.name, username: person.login || "", email: person.email || "", role: entry.level === "manage" ? "admin" : "employee", level: entry.level, isActive: true, hubAccount: true, createdAt: now, updatedAt: now };
  });
}

module.exports = { ACTIONS, SECRET_FIELDS, DROPPED_FIELDS, proposeCtrMap, checkCtrMap, convertCtr, remapIds, ctrPeople };
