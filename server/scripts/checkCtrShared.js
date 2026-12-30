// Checks CTR Monitor before (and after) it shares the old CTR app's database.
// Run on the server from the API folder:
//
//   node scripts/checkCtrShared.js                      read only: changes nothing
//   node scripts/checkCtrShared.js --remove-leftovers   also deletes the hub's leftover
//                                                       copies of people in the old users
//
// It reads the API's .env (or ENV_FILE) and prints, never a password or address:
//   - whether shared mode is on, and which database CTR uses, with its record counts;
//   - leftovers: people the hub copied into the old app's users before shared mode
//     (hubAccount: true and no password). The old app's own logins always have a
//     password, so --remove-leftovers never touches them;
//   - for everyone with CTR access in Glow Hub, which old CTR login they will be
//     linked to the first time they open CTR (the same rules as modules/ctr/people.js).
//     A match by username only is marked "check": make sure it is the same person.
const dotenv = require("dotenv");

dotenv.config({ path: process.env.ENV_FILE || ".env", quiet: true });

const mongoose = require("mongoose");
const { coreUri, moduleUri } = require("../db/connections");
const { moduleLevel } = require("../utils/moduleAccess");

const removeLeftovers = process.argv.includes("--remove-leftovers");
const LEFTOVER = { hubAccount: true, passwordHash: { $exists: false } };
const dbName = (uri) => (String(uri).match(/\.net\/([^?]*)/) || String(uri).match(/:\d+\/([^?]*)/) || [])[1] || "(none in the address: 'test')";
const escapeRegExp = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

async function main() {
  const ctrUri = process.env.MONGODB_URI_CTR;
  console.log("Shared mode (CTR_SHARED_DB):", /^(1|true|yes)$/i.test(String(process.env.CTR_SHARED_DB || "").trim()) ? "ON" : "OFF");
  if (!ctrUri) throw new Error("MONGODB_URI_CTR is not set in this .env.");
  if (ctrUri === coreUri()) throw new Error("MONGODB_URI_CTR is the same as the core database; it must be the old CTR app's database.");
  console.log("CTR database:", dbName(moduleUri("ctr")));

  const ctr = await mongoose.createConnection(ctrUri, { serverSelectionTimeoutMS: 30000 }).asPromise();
  const core = await mongoose.createConnection(coreUri(), { serverSelectionTimeoutMS: 30000 }).asPromise();
  try {
    const names = (await ctr.db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name).filter((n) => !n.startsWith("system.")).sort();
    if (!names.length) console.log("  This database is EMPTY. The old CTR data is in another database; check the name in MONGODB_URI_CTR.");
    for (const name of names) console.log(`  ${name}: ${await ctr.db.collection(name).countDocuments()}`);

    const logins = ctr.db.collection("users");
    const leftovers = await logins.countDocuments(LEFTOVER);
    console.log(`\nLeftovers from before shared mode: ${leftovers}`);
    if (leftovers && removeLeftovers) {
      const { deletedCount } = await logins.deleteMany(LEFTOVER);
      console.log(`  Deleted ${deletedCount}.`);
    } else if (leftovers) console.log("  Run again with --remove-leftovers to delete them.");

    const old = await logins.find({ passwordHash: { $exists: true } }, { projection: { fullName: 1, username: 1, email: 1, role: 1, isActive: 1, hubUserId: 1 } }).toArray();
    const people = (await core.db.collection("users").find({ role: { $in: ["admin", "employee"] }, isActive: true }, { projection: { name: 1, username: 1, email: 1, role: 1, isOwner: 1, modules: 1 } }).toArray())
      .filter((user) => moduleLevel(user, "ctr"));
    console.log(`\nOld CTR logins: ${old.length}. Hub people with CTR access: ${people.length}.`);

    const taken = new Set(old.filter((login) => login.hubUserId).map((login) => String(login._id)));
    const free = (login) => login && !taken.has(String(login._id));
    const label = (login) => `${login.fullName || "(no name)"} [${login.username}]${login.isActive === false ? " (inactive in the old app)" : ""}`;
    for (const person of people) {
      const who = `${person.name} (${person.username || person.email || "no login name"}, ${moduleLevel(person, "ctr")})`;
      const linked = old.find((login) => login.hubUserId === String(person._id));
      if (linked) { console.log(`  linked     ${who} -> ${label(linked)}`); continue; }
      const email = String(person.email || "").trim();
      const byEmail = email && old.find((login) => free(login) && new RegExp(`^${escapeRegExp(email)}$`, "i").test(login.email || ""));
      const byName = !byEmail && person.username && old.find((login) => free(login) && login.username === person.username);
      const match = byEmail || byName;
      if (match) {
        taken.add(String(match._id));
        console.log(`  ${byEmail ? "by email  " : "CHECK     "} ${who} -> ${label(match)}${byEmail ? "" : "   (same username only: is this the same person?)"}`);
      } else console.log(`  new login  ${who}: gets a new CTR login nobody can sign in with`);
    }
    const unlinked = old.filter((login) => !taken.has(String(login._id)) && login.isActive !== false);
    if (unlinked.length) console.log(`\nOld logins nobody in Glow Hub links to (they can still use the old app): ${unlinked.map(label).join(", ")}`);
    console.log(removeLeftovers ? "\nDone." : "\nNothing was changed.");
  } finally {
    await Promise.all([ctr.close(), core.close()]);
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
