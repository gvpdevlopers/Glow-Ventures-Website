// Moving the old SMM Support database into Glow Hub. Pure functions, shared by
// scripts/importRelay.js and the tests.
//
// 1. proposeRelayMap: each old SMM Support account is matched to a hub account by
//    email, then by exact name. Disabled accounts default to "skip". The owner
//    reviews the result in a JSON file.
// 2. convertRelay: requests point at hub account ids. Old passwords, sessions
//    and undo data are never copied.

const { LEVEL_RANK } = require("./moduleGrant");

const ACTIONS = Object.freeze(["match", "invite", "skip"]);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const norm = (value) => String(value || "").trim().toLowerCase();

const levelFor = (account) => (account.role === "admin" ? "manage" : "edit");
const relayRoleFor = (account) => (account.role === "senior" ? "senior" : "team");

/**
 * @param oldUsers  SMM Support's users: { _id, name, email, role, disabled }
 * @param hubUsers  hub accounts: { _id, name, email, username, role, isActive }
 */
function proposeRelayMap(oldUsers, hubUsers) {
  const staff = hubUsers.filter((user) => user.role !== "client");
  const byEmail = new Map(staff.filter((user) => user.email).map((user) => [norm(user.email), user]));
  const byName = new Map();
  for (const user of staff) byName.set(norm(user.name), byName.has(norm(user.name)) ? null : user);

  return oldUsers
    .slice()
    .sort((a, b) => String(a.name).localeCompare(String(b.name)))
    .map((account) => {
      let user = byEmail.get(norm(account.email)) || null;
      let matchedBy = user ? "email" : null;
      if (!user && byName.get(norm(account.name))) { user = byName.get(norm(account.name)); matchedBy = "name"; }
      return {
        relayId: String(account._id),
        relayName: account.name,
        relayEmail: norm(account.email),
        relayRole: account.role,
        disabledInRelay: Boolean(account.disabled),
        action: account.disabled ? "skip" : user ? "match" : "invite",
        level: levelFor(account),
        // Team or Senior for people at edit level.
        role: relayRoleFor(account),
        hubUserId: user ? String(user._id) : null,
        hubName: user ? user.name : null,
        hubLogin: user ? user.email || user.username || null : null,
        matchedBy,
      };
    });
}

/** Checks a reviewed map. Returns a list of problems (empty when it is ready). */
function checkRelayMap(map, hubUsers) {
  if (!Array.isArray(map)) return ["The map must be a list."];
  const problems = [];
  const byId = new Map(hubUsers.map((user) => [String(user._id), user]));
  const emails = new Set(hubUsers.filter((user) => user.email).map((user) => norm(user.email)));
  const targets = new Set();
  const sources = new Set();
  for (const entry of map) {
    const label = entry?.relayEmail || entry?.relayId || "(unknown)";
    if (sources.has(entry?.relayId)) problems.push(`${label}: listed twice.`);
    sources.add(entry?.relayId);
    if (!ACTIONS.includes(entry?.action)) { problems.push(`${label}: action must be match, invite or skip.`); continue; }
    if (entry.action === "skip") continue;
    if (!(entry.level in LEVEL_RANK)) problems.push(`${label}: level must be view, edit or manage.`);
    if (!["team", "senior"].includes(entry.role)) problems.push(`${label}: role must be team or senior.`);
    if (entry.action === "match") {
      const user = byId.get(String(entry.hubUserId));
      if (!user) problems.push(`${label}: hub account ${entry.hubUserId} not found.`);
      else if (user.role === "client") problems.push(`${label}: ${user.name} is a client account; clients cannot have modules.`);
      if (targets.has(String(entry.hubUserId))) problems.push(`${label}: hub account ${entry.hubUserId} is used twice.`);
      targets.add(String(entry.hubUserId));
    } else {
      if (!EMAIL.test(entry.relayEmail || "")) problems.push(`${label}: an invite needs a valid relayEmail.`);
      else if (emails.has(norm(entry.relayEmail))) problems.push(`${label}: a hub account already uses ${entry.relayEmail}. Match to it instead.`);
      emails.add(norm(entry.relayEmail));
    }
  }
  return problems;
}

/**
 * Rewrites old requests for the hub.
 * @param requests  old supportrequests documents
 * @param people    { [oldUserId]: { id, name } } for matched and invited people
 */
function convertRelay(requests, people) {
  const idFor = (oldId) => (oldId && people[String(oldId)] ? people[String(oldId)].id : oldId);
  const warnings = new Set();
  const converted = requests.map((request) => {
    const doc = { ...request };
    for (const key of ["createdBy", "assignedTo"]) {
      if (doc[key]?.id) {
        const person = people[String(doc[key].id)];
        if (person) doc[key] = { id: person.id, name: person.name };
        else warnings.add(`${doc[key].name || doc[key].id} has no hub account; their requests keep the old name.`);
      }
    }
    if (Array.isArray(doc.history)) doc.history = doc.history.map((step) => (step?.actorId ? { ...step, actorId: idFor(step.actorId) } : step));
    doc.undo = null; // undo belongs to the old app's sessions
    return doc;
  });
  return { requests: converted, warnings: [...warnings] };
}

module.exports = { ACTIONS, proposeRelayMap, checkRelayMap, convertRelay };
