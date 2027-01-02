// SMM Support demo: three clearly named demo sign-ins and 25 requests taken from the old support
// sheet's "March 2025" tab, each with a history, so the module can be shown with real-looking work.
//
//   cd server && node scripts/seedSupportDemo.mjs            add or reset the demo
//   cd server && node scripts/seedSupportDemo.mjs --remove   take it all out again
//
// Accounts (password Demo-Support-2026): demo.support1, demo.support2 (team) and demo.senior (senior).
// Their e-mail ends in @local.test, a reserved name that is never a real mailbox.
// Running it again first deletes the requests these accounts logged, so it never doubles up.
// The sheet's dates are from 2025; requests are placed over the last 10 days so the queues, the
// 24-hour checks and Team activity show them. Order IDs, issues, sources, statuses and notes are the sheet's.
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
require("dotenv").config({ path: path.resolve(here, "..", process.env.ENV_FILE || ".env"), quiet: true });
if (process.env.NODE_ENV === "production" && !process.env.DEMO_ALLOW_PRODUCTION) { console.error("Refusing: NODE_ENV is production."); process.exit(1); }
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const { coreUri, moduleUri } = require("../db/connections");

const PASSWORD = "Demo-Support-2026";
const PEOPLE = [
  { username: "demo.support1", name: "Demo Support 1", relayRole: "team" },
  { username: "demo.support2", name: "Demo Support 2", relayRole: "team" },
  { username: "demo.senior", name: "Demo Senior", relayRole: "senior" },
];
const hosts = (uri) => uri.replace(/^mongodb(\+srv)?:\/\//i, "").replace(/^[^@/]*@/, "").split(/[/?]/)[0];

// [order ID, issue, source, status, note from the sheet]
const ROWS = [
  ["410719", "marked_completed_without_done", "whatsapp", "completed", "refill manually"],
  ["407594", "zero_start_count", "website", "completed", ""],
  ["412036", "speedup", "whatsapp", "completed", "Instagram username changed"],
  ["408739", "refill", "website", "completed", "Refill manually"],
  ["412430", "refill", "website", "completed", "Refill manually"],
  ["419975", "speedup", "whatsapp", "completed", "processed for refund."],
  ["439563", "speedup", "website", "sent_to_admin", "manual order"],
  ["442348", "speedup", "website", "sent_to_admin", "manual order"],
  ["443624", "speedup", "website", "sent_to_admin", "manual"],
  ["407620", "refill", "website", "made_partial", "refill manually"],
  ["407621", "refill", "website", "made_partial", "refill manually"],
  ["421100", "marked_completed_without_done", "whatsapp", "refunded", "same start count as 421101"],
  ["421105", "marked_completed_without_done", "whatsapp", "refunded", "same link and same start count as 421106"],
  ["423668", "cancellation", "whatsapp", "rejected", "completed"],
  ["423668", "cancellation", "website", "rejected", "completed (asked again on a ticket)"],
  ["440075", "marked_completed_without_done", "whatsapp", "in_progress", "Profile is unavailable"],
  ["441502", "marked_completed_without_done", "whatsapp", "in_progress", "refill requested"],
  ["422624", "refill", "button", "in_progress", "Profile isn't available"],
  ["421758", "cancellation", "whatsapp", "cancelled", "error"],
  ["426941", "refill", "button", "checked_once", "308 Remaining"],
  ["412033", "speedup", "whatsapp", "checked_twice", "Instagram username changed"],
  ["433820", "zero_start_count", "whatsapp", "pending", "The service is medium quality (no refill guaranteed)"],
  ["433827", "zero_start_count", "whatsapp", "pending", "The service is medium quality (no refill guaranteed)"],
  ["422950", "marked_completed_without_done", "whatsapp", "raised_again", "Watchtime hours is not completed"],
  ["440071", "refill", "whatsapp", "pending_again", "Dropped below start count"],
];
const CLOSED = new Set(["completed", "rejected", "made_partial", "refunded", "cancelled", "processed_manually"]);
const FLAG_CYCLE = ["closed", "informed", "to_close"]; // a mix, so "flag to close" shows in the list
const H = 3600000;

function build(row, index, people, now) {
  const [orderId, type, channel, sheetStatus, note] = row;
  const adder = people[index % 2];                       // the two team members log; the senior works some
  const owner = index % 5 === 4 ? people[2] : adder;
  const by = (p) => ({ by: p.relayRole === "senior" ? "senior" : "team", actorId: p.id, actorName: p.name });
  const stillOpen = !CLOSED.has(sheetStatus);
  // Open work is recent (today and yesterday) so its checks are due now; closed work is spread back 10 days.
  const created = now - (stillOpen ? (2 + (index % 30)) * H : (30 + index * 8) * H);
  const at = (hours) => new Date(created + hours * H).toISOString();
  const history = [{ at: at(0), action: "Logged request", kind: "created", ...by(adder) },
    { at: at(0), action: "Assigned request", kind: "assigned", note: `Assigned to ${owner.name}`, ...by(adder) }];
  const doc = { orderId, type, channel, notes: note, createdAt: at(0), createdBy: { id: adder.id, name: adder.name }, assignedTo: { id: owner.id, name: owner.name },
    status: sheetStatus, flag: "", firstRaisedAt: null, lastRaisedAt: null, nextCheckAt: null, lastCheckedAt: null, refundAmount: null,
    service: null, order: { orderId, user: "", charge: 0, link: "", startCount: 0, current: null, quantity: 0, finalQuantity: null, service: "", orderStatus: "", remains: 0, createdAt: "", mode: "" }, smmQualityOrder: null, archivedAt: null };
  const raise = (h, action = "Raised with the provider") => { doc.firstRaisedAt ||= at(h); doc.lastRaisedAt = at(h); history.push({ at: at(h), action, kind: "raised", ...by(owner) }); };
  if (sheetStatus === "pending") return finish();
  if (sheetStatus === "sent_to_admin") { history.push({ at: at(0.5), action: "Sent to admin", kind: "updated", ...by(owner), note: note || undefined }); return finish(); }
  raise(0.5);
  if (["checked_once", "checked_twice", "pending_again", "raised_again"].includes(sheetStatus) || CLOSED.has(sheetStatus)) {
    const checks = sheetStatus === "checked_twice" ? 2 : sheetStatus === "checked_once" ? 1 : 0;
    for (let c = 1; c <= checks; c++) history.push({ at: at(0.5 + c * 0.4), action: "Checked request", kind: "checked", ...by(owner), note: c === checks ? note : undefined });
    if (sheetStatus.startsWith("checked_")) doc.status = "in_progress";
  }
  if (sheetStatus === "pending_again" || sheetStatus === "raised_again") { history.push({ at: at(1), action: "Checked - unresolved", kind: "checked", ...by(owner) }); }
  if (sheetStatus === "raised_again") raise(1.2, "Raised again");
  if (["in_progress", "checked_once", "checked_twice", "raised_again"].includes(sheetStatus)) doc.nextCheckAt = new Date(new Date(doc.lastRaisedAt).getTime() + 24 * H).toISOString();
  if (CLOSED.has(sheetStatus)) {
    const money = sheetStatus === "refunded" ? 1.25 + (index % 3) : sheetStatus === "made_partial" ? 0.6 : null;
    doc.refundAmount = money;
    const closer = sheetStatus === "refunded" ? people[2] : owner;           // refunds go through the senior
    history.push({ at: at(24), action: { completed: "Marked completed", rejected: "Rejected", made_partial: "Made partial", refunded: "Refunded", cancelled: "Cancelled" }[sheetStatus], kind: "closed", ...by(closer), note: money != null ? `$${money.toFixed(2)}` : undefined });
    doc.lastCheckedAt = at(24);
    doc.flag = FLAG_CYCLE[index % 3];
    if (doc.flag !== "to_close") history.push({ at: at(24.5), action: doc.flag === "closed" ? "Flag closed" : "Customer informed", kind: "updated", ...by(closer) });
    else history.push({ at: at(24.5), action: "Flag to close", kind: "updated", ...by(closer) });
  }
  return finish();
  function finish() { doc.history = history; doc.version = history.length; return doc; }
}

async function main() {
  const remove = process.argv.includes("--remove");
  const core = coreUri(), relayUri = moduleUri("relay");
  if (!core || !relayUri) throw new Error("The core and SMM Support databases must both be configured.");
  console.log(`Core database: ${hosts(core)}\nSMM Support database: ${hosts(relayUri)}`);
  await mongoose.connect(core);
  const User = require("../models/User");
  const relay = await import("../modules/relay/index.js");
  if (!(await relay.connectRelay(relayUri))) throw new Error("Could not reach the SMM Support database.");
  const { SupportRequest } = await import("../modules/relay/request-model.js");
  const { RelayProfile } = await import("../modules/relay/profile-model.js");

  const emails = PEOPLE.map((p) => `${p.username}@local.test`);
  const existing = await User.find({ email: { $in: emails } }).select("_id");
  const ids = existing.map((u) => String(u._id));
  const cleared = await SupportRequest.deleteMany({ "createdBy.id": { $in: ids } });
  console.log(`Removed ${cleared.deletedCount} earlier demo requests.`);
  if (remove) {
    await RelayProfile.deleteMany({ _id: { $in: ids } });
    const gone = await User.deleteMany({ email: { $in: emails } });
    console.log(`Removed ${gone.deletedCount} demo accounts.`);
    return;
  }
  const password = await bcrypt.hash(PASSWORD, 10);
  const people = [];
  for (const person of PEOPLE) {
    const email = `${person.username}@local.test`;
    const taken = await User.findOne({ username: person.username }).select("email");
    if (taken && taken.email !== email) throw new Error(`The username ${person.username} belongs to another account; nothing was changed for it.`);
    await User.updateOne({ username: person.username }, { $set: { name: person.name, email, username: person.username, password, role: "employee", isActive: true, isOwner: false, modules: [{ key: "relay", level: "edit" }] }, $inc: { tokenVersion: 1 } }, { upsert: true, runValidators: true });
    const user = await User.findOne({ username: person.username }).select("_id");
    await RelayProfile.updateOne({ _id: String(user._id) }, { $set: { role: person.relayRole } }, { upsert: true });
    people.push({ ...person, id: String(user._id) });
    console.log(`account  ${person.username} / ${PASSWORD}  (${person.relayRole})`);
  }
  const now = Date.now();
  const docs = ROWS.map((row, index) => build(row, index, people, now));
  await SupportRequest.insertMany(docs);
  const tally = docs.reduce((t, d) => ({ ...t, [d.status]: (t[d.status] || 0) + 1 }), {});
  console.log(`Added ${docs.length} requests: ${Object.entries(tally).map(([k, v]) => `${v} ${k}`).join(", ")}.`);
}

main().then(() => process.exit(0)).catch((error) => { console.error(error.message); process.exit(1); });
