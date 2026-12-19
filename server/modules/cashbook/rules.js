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
      doc: { from: me.username, name: me.name, role: me.role, roleLabel: String(data.roleLabel || "").slice(0, 40), text, at: new Date().toISOString() },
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
    return { c, id, doc: data };
  }
  if (!current) throw new CashbookError(404, "That entry no longer exists.");
  if (!isBoss) {
    if (current.createdBy !== me.username) throw new CashbookError(403, "You can only change your own entries.");
    if (current.deleted) throw new CashbookError(403, "Only the Boss can restore deleted entries.");
    if ("deleted" in data && data.deleted !== true) throw new CashbookError(403, "Only the Boss can restore deleted entries.");
    if ("status" in data && !(data.status === "ok" && current.status === "rejected")) delete data.status;
    for (const key of ["approvedBy", "approvedAt", "createdBy", "holder"]) delete data[key];
  }
  return { c, id, doc: { ...current, ...data } };
}

module.exports = { CashbookError, COLLECTIONS, HUB_PEOPLE, planWrite };
