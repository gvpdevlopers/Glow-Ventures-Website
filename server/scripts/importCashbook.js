// Explicit operator command; never loads application .env or uses its connection.
// Moves the old Cash Book (its data.json) into Glow Hub. See Docs/hub-phase-2.md.
//
// Step 1, propose who is who (writes only the map file):
//   MIGRATION_MONGO_URI=... node scripts/importCashbook.js --data COPY_OF_data.json --database CORE_DB --map cashbook-map.json
// Step 2, after the owner has reviewed the map, check what would happen:
//   (same command again: the map file now exists, so it is read, checked and a dry run is printed)
// Step 3, write it:
//   (same command with --apply)
//
// MIGRATION_CASHBOOK_URI (and --cashbook-database) point at Cash Book's own
// database; without them the core database is used (collections cashbook_*).
// --apply refuses to run if Cash Book's collections already hold data.
const fs = require("fs");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const { COLLECTION_NAMES } = require("../modules/cashbook/store");
const { createInvite, inviteLink, unusablePassword } = require("../utils/invites");
const { readCashbookData, proposeAccountMap, checkAccountMap, modulesWithCashbook, convertCashbook } = require("../utils/cashbookImport");

const help = "--data FILE --database CORE_DB --map FILE [--cashbook-database NAME] [--apply]. Set MIGRATION_MONGO_URI (and optionally MIGRATION_CASHBOOK_URI) separately. Without --apply, nothing is written to any database.";
const DB_NAME = /^[a-zA-Z0-9_-]{1,63}$/;

function parseOptions(args) {
  const options = {};
  const valued = ["--data", "--database", "--map", "--cashbook-database"];
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (key === "--apply") { options.apply = true; continue; }
    if (!valued.includes(key)) throw new Error(`Unknown argument ${key}. ${help}`);
    const value = args[++i];
    if (!value || value.startsWith("--")) throw new Error(`${key} needs a value. ${help}`);
    options[key.slice(2).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = value;
  }
  if (!options.data) throw new Error(`--data is required. ${help}`);
  if (!options.map) throw new Error(`--map is required. ${help}`);
  if (!DB_NAME.test(options.database || "")) throw new Error(`--database is required. ${help}`);
  if (options.cashbookDatabase && !DB_NAME.test(options.cashbookDatabase)) throw new Error("--cashbook-database is not a valid name.");
  return options;
}

async function main(args = process.argv.slice(2), { env = process.env, log = console.log } = {}) {
  if (!args.length || args.includes("--help")) { log(help); return; }
  const options = parseOptions(args);
  if (!env.MIGRATION_MONGO_URI) throw new Error("Set MIGRATION_MONGO_URI to the hub's core cluster.");
  const data = readCashbookData(fs.readFileSync(options.data, "utf8"));

  const core = await mongoose.createConnection(env.MIGRATION_MONGO_URI, { dbName: options.database }).asPromise();
  let cashbook = null;
  try {
    const users = core.db.collection("users");
    const hubUsers = await users.find({}, { projection: { name: 1, username: 1, email: 1, role: 1, isActive: 1, modules: 1 } }).toArray();

    if (!fs.existsSync(options.map)) {
      const proposal = proposeAccountMap(data.accounts, hubUsers);
      fs.writeFileSync(options.map, `${JSON.stringify(proposal, null, 2)}\n`, { flag: "wx" });
      log(`Wrote ${proposal.length} proposed matches to ${options.map}. Nothing else was written.`);
      for (const entry of proposal) {
        log(`  ${entry.cashbookUsername.padEnd(24)} ${entry.action === "match" ? `→ ${entry.hubName} (${entry.hubLogin}, by ${entry.matchedBy})` : "→ new hub account, invite link"} at ${entry.level}`);
      }
      log("Review it: set each action to match (with hubUserId), invite (with newUsername) or skip, and each level. Then run again.");
      return;
    }

    const map = JSON.parse(fs.readFileSync(options.map, "utf8"));
    const problems = checkAccountMap(map, hubUsers);
    if (problems.length) throw new Error(`The map needs changes:\n  ${problems.join("\n  ")}`);

    const byId = new Map(hubUsers.map((user) => [String(user._id), user]));
    const matched = map.filter((entry) => entry.action === "match");
    const invited = map.filter((entry) => entry.action === "invite");
    const skipped = map.filter((entry) => entry.action === "skip");

    const cashbookUri = env.MIGRATION_CASHBOOK_URI || env.MIGRATION_MONGO_URI;
    const cashbookDb = options.cashbookDatabase || options.database;
    cashbook = await mongoose.createConnection(cashbookUri, { dbName: cashbookDb }).asPromise();
    const counts = {};
    for (const [key, name] of Object.entries(COLLECTION_NAMES)) counts[key] = await cashbook.db.collection(name).countDocuments();

    log(`${options.apply ? "Applying" : "Dry run"}: core "${options.database}", Cash Book data into "${cashbookDb}".`);
    log(`  ${Object.keys(data.txns).length} entries, ${Object.keys(data.chat).length} chat messages, ${Object.keys(data.accounts).length} old logins.`);
    for (const entry of matched) log(`  match   ${entry.cashbookUsername} → ${byId.get(String(entry.hubUserId)).name}: Cash Book at ${entry.level}`);
    for (const entry of invited) log(`  invite  ${entry.cashbookUsername} → new staff account "${entry.newUsername}" (${entry.cashbookName}): Cash Book at ${entry.level}`);
    for (const entry of skipped) log(`  skip    ${entry.cashbookUsername}: no hub account; their entries stay under their old name`);
    if (Object.values(counts).some(Boolean)) {
      throw new Error(`Cash Book collections in "${cashbookDb}" already hold data (${JSON.stringify(counts)}). Nothing was written.`);
    }

    // Preview the conversion with placeholder ids for invited people.
    const people = {};
    for (const entry of matched) people[entry.cashbookUsername] = { id: String(entry.hubUserId), name: byId.get(String(entry.hubUserId)).name };
    for (const entry of invited) people[entry.cashbookUsername] = { id: `new:${entry.newUsername}`, name: entry.cashbookName };
    const preview = convertCashbook(data, people, map);
    for (const rename of preview.renamed) log(`  rename  entries for "${rename.from}" now show "${rename.to}"`);
    for (const warning of preview.warnings.slice(0, 20)) log(`  note    ${warning}`);
    if (preview.warnings.length > 20) log(`  note    …and ${preview.warnings.length - 20} more`);

    if (!options.apply) { log("Nothing written. Add --apply to make these changes."); return; }

    for (const entry of matched) {
      const user = byId.get(String(entry.hubUserId));
      await users.updateOne({ _id: user._id }, { $set: { modules: modulesWithCashbook(user, entry.level) } });
    }
    const links = [];
    for (const entry of invited) {
      const invite = createInvite();
      const now = new Date();
      const { insertedId } = await users.insertOne({
        name: String(entry.cashbookName).slice(0, 80),
        username: entry.newUsername.toLowerCase(),
        password: await bcrypt.hash(unusablePassword(), 10),
        role: "employee",
        modules: [{ key: "cashbook", level: entry.level }],
        isOwner: false,
        isActive: true,
        tokenVersion: 0,
        inviteTokenHash: invite.hash,
        inviteExpiresAt: invite.expiresAt,
        createdAt: now,
        updatedAt: now,
      });
      people[entry.cashbookUsername] = { id: String(insertedId), name: entry.cashbookName };
      links.push(`${entry.newUsername}: ${inviteLink(invite.token)}`);
    }

    const result = convertCashbook(data, people, map);
    if (result.txns.length) await cashbook.db.collection(COLLECTION_NAMES.txns).insertMany(result.txns);
    if (result.chat.length) await cashbook.db.collection(COLLECTION_NAMES.chat).insertMany(result.chat);
    if (result.profiles.length) await cashbook.db.collection(COLLECTION_NAMES.profiles).insertMany(result.profiles);

    log(`Done. ${result.txns.length} entries, ${result.chat.length} messages, ${result.profiles.length} team roles, ${matched.length} people given access, ${invited.length} invited.`);
    if (links.length) {
      log("Invite links (valid 7 days; send each one privately):");
      for (const link of links) log(`  ${link}`);
    }
  } finally {
    await core.close();
    if (cashbook) await cashbook.close();
  }
}

if (require.main === module) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}

module.exports = { main, parseOptions };
