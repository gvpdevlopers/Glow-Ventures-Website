// Adds three easy test sign-ins to a LOCAL database, for trying the dashboards:
//
//   admin    / admin      owner admin (every module)
//   employee / employee   staff, edit access to every module
//   user     / user       client, can order every service
//
//   cd server && npm run seed:test-accounts          (uses server/.env or ENV_FILE)
//   cd server && npm run seed:test-accounts -- --allow-hosted
//
// These passwords are trivially guessable, so by default the script refuses to run unless the core
// database is on this computer (localhost / 127.0.0.1) and NODE_ENV is not production.
// --allow-hosted is the owner's explicit choice to put them on a hosted database too (the dev site):
// anyone who can reach that site can then sign in as owner. Running it again
// resets the three passwords. An existing account with one of these usernames that this script
// did not create is left alone.
//
// Before real data goes in, take them out again:
//
//   cd server && npm run seed:test-accounts -- --remove --dry-run   (shows what would change)
//   cd server && npm run seed:test-accounts -- --remove
//
// --remove only touches accounts this script made (their e-mail ends in @local.test). One with no
// orders or assigned work is deleted. One that orders or other records point to is switched off
// instead: its sign-in stops working, its sessions end and its password becomes random, so the
// history stays readable. Removing works on any database, because it only ever takes access away.
const path = require("path");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const { coreUri } = require("../db/connections");

const TEST_DOMAIN = "local.test"; // reserved name: never a real mailbox
const everything = { mode: "groups", groups: ["content", "seo", "development"], serviceIds: [] };
const ACCOUNTS = [
  { username: "admin", name: "Test Admin", role: "admin", isOwner: true },
  { username: "employee", name: "Test Employee", role: "employee",
    modules: ["content", "ranking", "cashbook", "relay", "ctr"].map((key) => ({ key, level: "edit" })) },
  { username: "user", name: "Test User", role: "client", serviceAccess: everything },
];

/** Only a database on this machine may get these accounts. */
function assertLocal(uri) {
  if (process.env.NODE_ENV === "production") throw new Error("Refusing: NODE_ENV is production.");
  if (!uri) throw new Error("No core database configured (MONGODB_URI_CORE or MONGO_URI).");
  if (/^mongodb\+srv:/i.test(uri)) throw new Error("Refusing: this is a hosted (mongodb+srv) database, not a local one.");
  const hosts = uri.replace(/^mongodb:\/\//i, "").replace(/^[^@/]*@/, "").split("/")[0].split(",");
  const local = hosts.every((host) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host.trim()));
  if (!local) throw new Error(`Refusing: the database is not on this computer (${hosts.map((h) => h.replace(/:\d+$/, "")).join(", ")}).`);
}

/** Host names only, without the user name or password, so the log says which database was changed. */
function describeHosts(uri) {
  return uri.replace(/^mongodb(\+srv)?:\/\//i, "").replace(/^[^@/]*@/, "").split(/[/?]/)[0];
}

/** Takes the test sign-ins out. Returns one line per account for the log. */
async function removeAccounts({ User, Order, dryRun = false }) {
  const lines = [];
  for (const account of ACCOUNTS) {
    const email = `${account.username}@${TEST_DOMAIN}`;
    const user = await User.findOne({ username: account.username, email }).select("_id isActive");
    if (!user) { lines.push(`absent   ${account.username}: no test account to remove.`); continue; }
    const linked = await Order.countDocuments({ $or: [{ client: user._id }, { assignedTo: user._id }] });
    if (!linked) {
      if (!dryRun) await User.deleteOne({ _id: user._id });
      lines.push(`${dryRun ? "would delete " : "deleted  "}${account.username}`);
      continue;
    }
    if (!dryRun) {
      const password = await bcrypt.hash(require("crypto").randomBytes(32).toString("hex"), 10);
      await User.updateOne({ _id: user._id }, { $set: { isActive: false, password, isOwner: false, modules: [] }, $inc: { tokenVersion: 1 } });
    }
    lines.push(`${dryRun ? "would switch off " : "switched off "}${account.username}: ${linked} order${linked === 1 ? "" : "s"} point to it, so it is kept without sign-in.`);
  }
  return lines;
}

async function main(args = process.argv.slice(2)) {
  // Settings load only when run as a command, never when tests import this file.
  require("dotenv").config({ path: path.resolve(__dirname, "..", process.env.ENV_FILE || ".env"), quiet: true });
  const uri = coreUri();
  if (args.includes("--remove")) {
    if (!uri) throw new Error("No core database configured (MONGODB_URI_CORE or MONGO_URI).");
    const dryRun = args.includes("--dry-run");
    console.log(`${dryRun ? "Dry run: nothing changes. " : ""}Removing the test sign-ins from ${describeHosts(uri)}`);
    await mongoose.connect(uri);
    const lines = await removeAccounts({ User: require("../models/User"), Order: require("../models/Order"), dryRun });
    for (const line of lines) console.log(line);
    await mongoose.disconnect();
    return;
  }
  if (args.includes("--allow-hosted")) {
    if (process.env.NODE_ENV === "production") throw new Error("Refusing: NODE_ENV is production.");
    if (!uri) throw new Error("No core database configured (MONGODB_URI_CORE or MONGO_URI).");
    console.log(`--allow-hosted: writing the test sign-ins to ${describeHosts(uri)}`);
  } else {
    assertLocal(uri);
  }
  await mongoose.connect(uri);
  const User = require("../models/User");
  for (const account of ACCOUNTS) {
    const email = `${account.username}@${TEST_DOMAIN}`;
    const existing = await User.findOne({ username: account.username }).select("_id email");
    if (existing && existing.email !== email) {
      console.log(`skipped  ${account.username}: that username belongs to another account (${existing.email}).`);
      continue;
    }
    const password = await bcrypt.hash(account.username, 10);
    const fields = { name: account.name, email, username: account.username, password, role: account.role, isActive: true,
      isOwner: account.isOwner === true, modules: account.modules || [], ...(account.serviceAccess ? { serviceAccess: account.serviceAccess } : {}) };
    // Resetting the password also ends that account's earlier sessions.
    await User.updateOne({ username: account.username }, { $set: fields, $inc: { tokenVersion: existing ? 1 : 0 } }, { upsert: true, runValidators: true });
    console.log(`${existing ? "reset   " : "created "} ${account.username} / ${account.username}  (${account.role}${account.isOwner ? ", owner" : ""})`);
  }
  await mongoose.disconnect();
}

if (require.main === module) {
  main().catch(async (error) => {
    console.error(error.message);
    await mongoose.disconnect().catch(() => {});
    process.exitCode = 1;
  });
}

module.exports = { assertLocal, describeHosts, removeAccounts, ACCOUNTS };
