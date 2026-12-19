// Explicit operator command; never loads application .env or uses its connection.
// Moves the old CTR Monitor database into Glow Hub. See Docs/hub-phase-4.md.
//
//   MIGRATION_MONGO_URI=<hub core cluster> \
//   MIGRATION_CTR_SOURCE_URI=<old CTR cluster, read only> \
//   MIGRATION_CTR_URI=<CTR's new database cluster> \
//   CTR_ENCRYPTION_KEY=<the key the hub will use> \
//   node scripts/importCtr.js --database CORE_DB --source-database OLD_DB --ctr-database NEW_DB --map ctr-map.json [--apply]
//
// First run (no map file yet): writes the proposed matches to the map file only.
// Next runs: checks the reviewed map and prints a dry run. --apply writes it.
// The old database is only read. --apply refuses if the new one already has data.
const fs = require("fs");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const { modulesWith } = require("../utils/moduleGrant");
const { createInvite, inviteLink, unusablePassword } = require("../utils/invites");
const { proposeCtrMap, checkCtrMap, convertCtr, ctrPeople } = require("../utils/ctrImport");
const { parseKey, encryptSecret } = require("../modules/ctr/utils/secretFields");

const help = "--database CORE_DB --source-database OLD_DB --ctr-database NEW_DB --map FILE [--apply]. Set MIGRATION_MONGO_URI, MIGRATION_CTR_SOURCE_URI, MIGRATION_CTR_URI and CTR_ENCRYPTION_KEY separately. Without --apply, nothing is written to any database.";
const DB_NAME = /^[a-zA-Z0-9_-]{1,63}$/;
// The old app's sign-in accounts; replaced by CTR's people records.
const USERS = "users";

function parseOptions(args) {
  const options = {};
  const valued = { "--database": "database", "--source-database": "sourceDatabase", "--ctr-database": "ctrDatabase", "--map": "map" };
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (key === "--apply") { options.apply = true; continue; }
    if (!valued[key]) throw new Error(`Unknown argument ${key}. ${help}`);
    const value = args[++i];
    if (!value || value.startsWith("--")) throw new Error(`${key} needs a value. ${help}`);
    options[valued[key]] = value;
  }
  for (const key of ["database", "sourceDatabase", "ctrDatabase"]) {
    if (!DB_NAME.test(options[key] || "")) throw new Error(`--${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)} is required. ${help}`);
  }
  if (!options.map) throw new Error(`--map is required. ${help}`);
  return options;
}

async function main(args = process.argv.slice(2), { env = process.env, log = console.log } = {}) {
  if (!args.length || args.includes("--help")) { log(help); return; }
  const options = parseOptions(args);
  for (const name of ["MIGRATION_MONGO_URI", "MIGRATION_CTR_SOURCE_URI", "MIGRATION_CTR_URI", "CTR_ENCRYPTION_KEY"]) {
    if (!env[name]) throw new Error(`Set ${name}.`);
  }
  const key = parseKey(env.CTR_ENCRYPTION_KEY);
  if (env.MIGRATION_CTR_SOURCE_URI === env.MIGRATION_CTR_URI && options.sourceDatabase === options.ctrDatabase) {
    throw new Error("The old and new CTR databases are the same. Choose a new database for the hub.");
  }

  const connections = [];
  const open = async (uri, dbName) => {
    const connection = await mongoose.createConnection(uri, { dbName }).asPromise();
    connections.push(connection);
    return connection.db;
  };
  try {
    const core = await open(env.MIGRATION_MONGO_URI, options.database);
    const source = await open(env.MIGRATION_CTR_SOURCE_URI, options.sourceDatabase);
    const users = core.collection("users");
    const hubUsers = await users.find({}, { projection: { name: 1, email: 1, username: 1, role: 1, isActive: 1, modules: 1 } }).toArray();
    const oldUsers = await source.collection(USERS).find({}, { projection: { fullName: 1, username: 1, email: 1, role: 1, isActive: 1, createdAt: 1 } }).toArray();

    if (!fs.existsSync(options.map)) {
      const proposal = proposeCtrMap(oldUsers, hubUsers);
      fs.writeFileSync(options.map, `${JSON.stringify(proposal, null, 2)}\n`, { flag: "wx" });
      log(`Wrote ${proposal.length} proposed matches to ${options.map}. Nothing else was written.`);
      for (const entry of proposal) {
        const target = entry.action === "match" ? `→ ${entry.hubName} (${entry.hubLogin}, by ${entry.matchedBy})` : entry.action === "invite" ? "→ new hub account, invite link" : "→ skip (inactive in CTR)";
        log(`  ${String(entry.ctrLogin).padEnd(24)} ${target}, ${entry.level}`);
      }
      log("Review it: set each action to match (with hubUserId), invite (with ctrEmail) or skip, and each level. Then run again.");
      return;
    }

    const map = JSON.parse(fs.readFileSync(options.map, "utf8"));
    const problems = checkCtrMap(map, hubUsers);
    const known = new Set(oldUsers.map((user) => String(user._id)));
    for (const entry of Array.isArray(map) ? map : []) if (!known.has(entry?.ctrId)) problems.push(`${entry?.ctrLogin || entry?.ctrId}: not an account in the old CTR database.`);
    for (const id of known) if (Array.isArray(map) && !map.some((entry) => entry?.ctrId === id)) problems.push(`Old account ${id} is missing from the map; add it (skip is fine).`);
    if (problems.length) throw new Error(`The map needs changes:\n  ${problems.join("\n  ")}`);

    const byId = new Map(hubUsers.map((user) => [String(user._id), user]));
    const matched = map.filter((entry) => entry.action === "match");
    const invited = map.filter((entry) => entry.action === "invite");
    const skipped = map.filter((entry) => entry.action === "skip");

    const names = (await source.listCollections({}, { nameOnly: true }).toArray())
      .map((collection) => collection.name)
      .filter((name) => name !== USERS && !name.startsWith("system."))
      .sort();
    const collections = {};
    for (const name of names) collections[name] = await source.collection(name).find({}).toArray();

    const target = await open(env.MIGRATION_CTR_URI, options.ctrDatabase);
    const existing = {};
    for (const name of [...names, USERS]) {
      const count = await target.collection(name).countDocuments();
      if (count) existing[name] = count;
    }

    log(`${options.apply ? "Applying" : "Dry run"}: core "${options.database}", old CTR "${options.sourceDatabase}" (read only), new CTR "${options.ctrDatabase}".`);
    log(`  ${oldUsers.length} old accounts; ${names.map((name) => `${collections[name].length} ${name}`).join(", ") || "no other collections"}.`);
    for (const entry of matched) log(`  match   ${entry.ctrLogin} → ${byId.get(String(entry.hubUserId)).name}: CTR at ${entry.level}`);
    for (const entry of invited) log(`  invite  ${entry.ctrLogin} → new staff account ${entry.ctrEmail} (${entry.ctrName}): CTR at ${entry.level}`);
    for (const entry of skipped) log(`  skip    ${entry.ctrLogin}: no hub account; their past work keeps their name`);
    if (Object.keys(existing).length) throw new Error(`The new CTR database already holds data (${JSON.stringify(existing)}). Nothing was written.`);

    // Dry run: convert with placeholder ids so problems show before anything is written.
    const preview = convertCtr(collections, { ids: new Map(), encrypt: (value) => encryptSecret(value, key), ObjectId: mongoose.Types.ObjectId });
    log(`  ${preview.counts.encrypted} platform passwords will be stored encrypted; ${preview.counts.dropped} development-only password copies dropped.`);
    if (!options.apply) { log("Nothing written. Add --apply to make these changes."); return; }

    const people = {};
    for (const entry of matched) {
      const user = byId.get(String(entry.hubUserId));
      await users.updateOne({ _id: user._id }, { $set: { modules: modulesWith(user, "ctr", entry.level) } });
      people[entry.ctrId] = { id: user._id, name: user.name, email: user.email || "", login: user.username || user.email || "" };
    }
    const links = [];
    for (const entry of invited) {
      const invite = createInvite();
      const now = new Date();
      const name = String(entry.ctrName || entry.ctrLogin).slice(0, 100);
      const { insertedId } = await users.insertOne({
        name,
        email: entry.ctrEmail,
        password: await bcrypt.hash(unusablePassword(), 10),
        role: "employee",
        modules: [{ key: "ctr", level: entry.level }],
        isOwner: false,
        isActive: true,
        tokenVersion: 0,
        inviteTokenHash: invite.hash,
        inviteExpiresAt: invite.expiresAt,
        createdAt: now,
        updatedAt: now,
      });
      people[entry.ctrId] = { id: insertedId, name, email: entry.ctrEmail, login: entry.ctrEmail };
      links.push(`${entry.ctrEmail}: ${inviteLink(invite.token)}`);
    }

    const ids = new Map(Object.entries(people).map(([oldId, person]) => [oldId, String(person.id)]));
    const result = convertCtr(collections, { ids, encrypt: (value) => encryptSecret(value, key), ObjectId: mongoose.Types.ObjectId });
    await target.collection(USERS).insertMany(ctrPeople(map, oldUsers, people));
    for (const name of names) {
      if (result.collections[name].length) await target.collection(name).insertMany(result.collections[name]);
      // Same indexes as the old database (the module does not build them itself).
      for (const index of await source.collection(name).indexes()) {
        if (index.name === "_id_") continue;
        const { key: fields, v: _v, ns: _ns, ...rest } = index;
        await target.collection(name).createIndex(fields, rest);
      }
    }

    log(`Done. ${names.length} collections copied, ${result.counts.encrypted} platform passwords encrypted, ${matched.length} people given access, ${invited.length} invited, ${skipped.length} kept by name only.`);
    if (links.length) {
      log("Invite links (valid 7 days; send each one privately):");
      for (const link of links) log(`  ${link}`);
    }
  } finally {
    await Promise.all(connections.map((connection) => connection.close()));
  }
}

if (require.main === module) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}

module.exports = { main, parseOptions };
