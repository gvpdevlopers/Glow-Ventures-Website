const crypto = require("crypto");

// Write rules for Cash Book entries, chat and team titles, ported from the old
// self-hosted server (Cash Book/server.js, write()). Signing in, adding people,
// removing them and passwords now belong to Glow Hub, so those account changes
// are refused here with a pointer to the hub.
//
// `me` is { username, name, role } where username is the hub account id and
// role is "admin" (Boss: Cash Book at manage) or "staff" (edit).

class CashbookError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const COLLECTIONS = Object.freeze(["accounts", "txns", "chat"]);
const OPS = Object.freeze(["add", "set", "update", "delete"]);
const ID_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;
const HUB_PEOPLE = "Add people, remove them and change passwords in Glow Hub, under People.";

// Entry rules the screen already follows, checked again here so a request sent
// outside the screen cannot store something the screen could never show right.
const TYPES = Object.freeze(["out", "in", "client"]);
const MAX_AMOUNT = 1000000;
const TEXT_LIMITS = Object.freeze({ note: 140, category: 40, client: 60, ref: 30, holder: 60 });
const HISTORY_VERBS = Object.freeze(["created", "requested", "edited", "deleted", "restored", "approved", "confirmed", "rejected"]);
const HISTORY_KEEP = 200;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
// The screen blocks future dates in the person's own time zone; allow the
// furthest time zone ahead of UTC so nobody is refused a real "today".
const latestDay = () => new Date(Date.now() + 14 * 3600000).toISOString().slice(0, 10);
const validDay = (value) => typeof value === "string" && DAY.test(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

/** Checks the fields of an entry that are being set; `keys` limits it to the ones changing. */
function checkEntry(doc, keys) {
  const has = (key) => !keys || keys.includes(key);
  if (has("type") && !TYPES.includes(doc.type)) throw new CashbookError(400, "Unknown entry type.");
  if (has("amount")) {
    const amount = Number(doc.amount);
    if (!Number.isFinite(amount) || amount <= 0) throw new CashbookError(400, "Enter an amount above zero.");
    if (amount > MAX_AMOUNT) throw new CashbookError(400, "Max ₹10,00,000 per entry.");
    doc.amount = Math.round(amount * 100) / 100;
  }
  if (has("date")) {
    if (!validDay(doc.date)) throw new CashbookError(400, "Pick a valid date.");
    if (doc.date > latestDay()) throw new CashbookError(400, "Future dates are not allowed.");
  }
  if (has("source") && doc.source != null && doc.source !== "" && doc.source !== "box") throw new CashbookError(400, "Unknown cash source.");
  for (const [key, max] of Object.entries(TEXT_LIMITS)) {
    if (!has(key) || doc[key] == null) continue;
    if (typeof doc[key] !== "string") throw new CashbookError(400, `${key} must be text.`);
    doc[key] = doc[key].slice(0, max);
  }
  if (has("ownPocket") && "ownPocket" in doc) doc.ownPocket = doc.ownPocket === true;
}

/** The stored history plus one new step, written by the server: who and when are never taken from the request. */
function nextHistory(previous, incoming, me, fallback) {
  const list = Array.isArray(previous) ? previous.slice(-HISTORY_KEEP + 1) : [];
  const last = Array.isArray(incoming) && incoming.length ? incoming[incoming.length - 1] : null;
  const action = last && HISTORY_VERBS.includes(last.a) ? last.a : fallback;
  return list.concat([{ a: action, by: me.name, at: new Date().toISOString(), d: String((last && last.d) || "").slice(0, 300) }]);
}

/** "Boss", or the team title, as the screen shows it next to a name. */
const roleLabel = (me) => (me.role === "admin" ? "Boss" : me.title || "Team member");

const clean = (data) => (data && typeof data === "object" && !Array.isArray(data) ? JSON.parse(JSON.stringify(data)) : {});
const newId = () => Date.now().toString(36) + crypto.randomBytes(4).toString("hex");

/**
 * Checks one write and works out what to store.
 *
 * @param me      the person writing
 * @param write   { c, op, id, data } as sent by the screen
 * @param current the stored document for that id, or null
 * @returns { c, id, doc } to store, or { c, id, remove: true }
 */
function planWrite(me, write, current = null) {
  const c = write?.c;
  const op = write?.op;
  const isBoss = me.role === "admin";
  let id = String(write?.id || "");
  const data = clean(write?.data);

  if (!COLLECTIONS.includes(c)) throw new CashbookError(400, "Unknown collection.");
  if (!OPS.includes(op)) throw new CashbookError(400, "Unknown action.");
  if (op === "add") id = newId();
  if (!ID_PATTERN.test(id)) throw new CashbookError(400, "Bad id.");

  if (c === "accounts") {
    // Only the Boss's team titles ("Project Manager", "HR") are kept here.
    if (op !== "update") throw new CashbookError(403, HUB_PEOPLE);
    if (!isBoss) throw new CashbookError(403, "Only the Boss can change team roles.");
    if (!current) throw new CashbookError(404, "That person no longer has Cash Book access.");
    const keys = Object.keys(data);
    if (keys.some((key) => key !== "title" && key !== "role")) throw new CashbookError(403, HUB_PEOPLE);
    if ("role" in data && data.role !== current.role) {
      throw new CashbookError(403, "Who is the Boss is set in Glow Hub: Cash Book at manage level.");
    }
    if (!("title" in data)) return { c: "profiles", id, doc: { title: current.title || "" } };
    return { c: "profiles", id, doc: { title: String(data.title).slice(0, 40) } };
  }

  if (c === "chat") {
    if (op === "delete") {
      if (current && !isBoss && current.from !== me.username) throw new CashbookError(403, "You can only delete your own messages.");
      return { c, id, remove: true };
    }
    if (op !== "add") throw new CashbookError(400, "Messages can't be edited.");
    const text = String(data.text || "").trim().slice(0, 500);
    if (!text) throw new CashbookError(400, "Empty message.");
    return {
      c,
      id,
      doc: { from: me.username, name: me.name, role: me.role, roleLabel: roleLabel(me), text, at: new Date().toISOString() },
    };
  }

  // txns
  if (op === "delete") {
    if (!isBoss) throw new CashbookError(403, "Only the Boss can erase entries.");
    return { c, id, remove: true };
  }
  if (op === "add" || op === "set") {
    if (current) throw new CashbookError(409, "Entry exists.");
    if (!isBoss) {
      data.holder = me.name;
      // New entries count at once.
      for (const key of ["approvedBy", "approvedAt", "status", "deleted", "deletedAt", "deletedBy"]) delete data[key];
    }
    data.createdBy = me.username;
    data.createdAt = new Date().toISOString();
    data.history = nextHistory([], data.history, me, "created");
    checkEntry(data);
    return { c, id, doc: data };
  }
  if (!current) throw new CashbookError(404, "That entry no longer exists.");
  if (!isBoss) {
    if (current.createdBy !== me.username) throw new CashbookError(403, "You can only change your own entries.");
    if (current.deleted) throw new CashbookError(403, "Only the Boss can restore deleted entries.");
    if ("deleted" in data && data.deleted !== true) throw new CashbookError(403, "Only the Boss can restore deleted entries.");
    if ("status" in data && !(data.status === "ok" && current.status === "rejected")) delete data.status;
    for (const key of ["approvedBy", "approvedAt", "createdBy", "holder"]) delete data[key];
    // A team member's own entry keeps its kind: an expense stays an expense.
    for (const key of ["type", "source"]) if (key in data && data[key] !== current[key]) delete data[key];
  }
  for (const key of ["createdBy", "createdAt", "no"]) delete data[key];
  if ("history" in data) data.history = nextHistory(current.history, data.history, me, "edited");
  if ("editedBy" in data || "editedAt" in data) { data.editedBy = me.username; data.editedAt = new Date().toISOString(); }
  if (data.deleted === true && !current.deleted) { data.deletedBy = me.username; data.deletedAt = new Date().toISOString(); }
  const doc = { ...current, ...data };
  checkEntry(doc, Object.keys(data));
  return { c, id, doc };
}

module.exports = { CashbookError, COLLECTIONS, HUB_PEOPLE, MAX_AMOUNT, planWrite };
