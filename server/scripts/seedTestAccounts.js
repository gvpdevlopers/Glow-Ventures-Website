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

async function main(args = process.argv.slice(2)) {
  // Settings load only when run as a command, never when tests import this file.
  require("dotenv").config({ path: path.resolve(__dirname, "..", process.env.ENV_FILE || ".env"), quiet: true });
  const uri = coreUri();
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

module.exports = { assertLocal, describeHosts, ACCOUNTS };
