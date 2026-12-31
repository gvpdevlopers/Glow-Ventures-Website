// Explicit operator command; never loads application .env or uses its connection.
// Moves the old SMM Support database into Glow Hub. See Docs/hub-phase-3.md.
//
//   MIGRATION_MONGO_URI=<hub core cluster> \
//   MIGRATION_RELAY_SOURCE_URI=<old Relay cluster, read only> \
//   MIGRATION_RELAY_URI=<Relay's new database cluster> \
//   node scripts/importRelay.js --database CORE_DB --source-database OLD_DB --relay-database NEW_DB --map relay-map.json [--apply]
//
// First run (no map file yet): writes the proposed matches to the map file only.
// Next runs: checks the reviewed map and prints a dry run. --apply writes it.
// The old database is only read. --apply refuses if the new one already has data.
const fs = require("fs");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const { modulesWith } = require("../utils/moduleGrant");
const { createInvite, inviteLink, unusablePassword } = require("../utils/invites");
const { proposeRelayMap, checkRelayMap, convertRelay } = require("../utils/relayImport");

const help = "--database CORE_DB --source-database OLD_DB --relay-database NEW_DB --map FILE [--apply]. Set MIGRATION_MONGO_URI, MIGRATION_RELAY_SOURCE_URI and MIGRATION_RELAY_URI separately. Without --apply, nothing is written to any database.";
const DB_NAME = /^[a-zA-Z0-9_-]{1,63}$/;
const COLLECTIONS = Object.freeze({ services: "services", requests: "supportrequests", profiles: "relayprofiles" });

function parseOptions(args) {
  const options = {};
  const valued = { "--database": "database", "--source-database": "sourceDatabase", "--relay-database": "relayDatabase", "--map": "map" };
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (key === "--apply") { options.apply = true; continue; }
    if (!valued[key]) throw new Error(`Unknown argument ${key}. ${help}`);
    const value = args[++i];
    if (!value || value.startsWith("--")) throw new Error(`${key} needs a value. ${help}`);
    options[valued[key]] = value;
  }
  for (const key of ["database", "sourceDatabase", "relayDatabase"]) {
    if (!DB_NAME.test(options[key] || "")) throw new Error(`--${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)} is required. ${help}`);
  }
  if (!options.map) throw new Error(`--map is required. ${help}`);
  return options;
}

async function main(args = process.argv.slice(2), { env = process.env, log = console.log } = {}) {
  if (!args.length || args.includes("--help")) { log(help); return; }
  const options = parseOptions(args);
  for (const name of ["MIGRATION_MONGO_URI", "MIGRATION_RELAY_SOURCE_URI", "MIGRATION_RELAY_URI"]) {
    if (!env[name]) throw new Error(`Set ${name}.`);
  }
  if (env.MIGRATION_RELAY_SOURCE_URI === env.MIGRATION_RELAY_URI && options.sourceDatabase === options.relayDatabase) {
    throw new Error("The old and new Relay databases are the same. Choose a new database for the hub.");
  }

  const connections = [];
  const open = async (uri, dbName) => {
    const connection = await mongoose.createConnection(uri, { dbName }).asPromise();
    connections.push(connection);
    return connection.db;
  };
  try {
    const core = await open(env.MIGRATION_MONGO_URI, options.database);
    const source = await open(env.MIGRATION_RELAY_SOURCE_URI, options.sourceDatabase);
    const users = core.collection("users");
    const hubUsers = await users.find({}, { projection: { name: 1, email: 1, username: 1, role: 1, isActive: 1, modules: 1 } }).toArray();
    const oldUsers = await source.collection("users").find({}, { projection: { name: 1, email: 1, role: 1, disabled: 1 } }).toArray();

    if (!fs.existsSync(options.map)) {
      const proposal = proposeRelayMap(oldUsers, hubUsers);
      fs.writeFileSync(options.map, `${JSON.stringify(proposal, null, 2)}\n`, { flag: "wx" });
      log(`Wrote ${proposal.length} proposed matches to ${options.map}. Nothing else was written.`);
      for (const entry of proposal) {
        const target = entry.action === "match" ? `→ ${entry.hubName} (${entry.hubLogin}, by ${entry.matchedBy})` : entry.action === "invite" ? "→ new hub account, invite link" : "→ skip (disabled in Relay)";
        log(`  ${entry.relayEmail.padEnd(32)} ${target}, ${entry.level === "manage" ? "manage" : `edit as ${entry.role}`}`);
      }
      log("Review it: set each action to match (with hubUserId), invite or skip, and each level and role. Then run again.");
      return;
    }

    const map = JSON.parse(fs.readFileSync(options.map, "utf8"));
    const problems = checkRelayMap(map, hubUsers);
    if (problems.length) throw new Error(`The map needs changes:\n  ${problems.join("\n  ")}`);

    const byId = new Map(hubUsers.map((user) => [String(user._id), user]));
    const matched = map.filter((entry) => entry.action === "match");
    const invited = map.filter((entry) => entry.action === "invite");
    const skipped = map.filter((entry) => entry.action === "skip");
    const [services, requests] = await Promise.all([
      source.collection(COLLECTIONS.services).find({}).toArray(),
      source.collection(COLLECTIONS.requests).find({}).toArray(),
    ]);

    const target = await open(env.MIGRATION_RELAY_URI, options.relayDatabase);
    const counts = {};
    for (const name of Object.values(COLLECTIONS)) counts[name] = await target.collection(name).countDocuments();

    log(`${options.apply ? "Applying" : "Dry run"}: core "${options.database}", old Relay "${options.sourceDatabase}" (read only), new Relay "${options.relayDatabase}".`);
    log(`  ${services.length} services, ${requests.length} requests, ${oldUsers.length} old accounts.`);
    for (const entry of matched) log(`  match   ${entry.relayEmail} → ${byId.get(String(entry.hubUserId)).name}: Relay at ${entry.level}${entry.level === "edit" ? ` as ${entry.role}` : ""}`);
    for (const entry of invited) log(`  invite  ${entry.relayEmail} → new staff account (${entry.relayName}): Relay at ${entry.level}`);
    for (const entry of skipped) log(`  skip    ${entry.relayEmail}: no hub account; their requests keep their name`);
    if (Object.values(counts).some(Boolean)) throw new Error(`The new Relay database already holds data (${JSON.stringify(counts)}). Nothing was written.`);

    const people = {};
    for (const entry of matched) people[entry.relayId] = { id: String(entry.hubUserId), name: byId.get(String(entry.hubUserId)).name };
    for (const entry of invited) people[entry.relayId] = { id: `new:${entry.relayEmail}`, name: entry.relayName };
    for (const warning of convertRelay(requests, people).warnings) log(`  note    ${warning}`);
    if (!options.apply) { log("Nothing written. Add --apply to make these changes."); return; }

    for (const entry of matched) {
      const user = byId.get(String(entry.hubUserId));
      await users.updateOne({ _id: user._id }, { $set: { modules: modulesWith(user, "relay", entry.level) } });
    }
    const links = [];
    for (const entry of invited) {
      const invite = createInvite();
      const now = new Date();
      const { insertedId } = await users.insertOne({
        name: String(entry.relayName).slice(0, 100),
        email: entry.relayEmail,
        password: await bcrypt.hash(unusablePassword(), 10),
        role: "employee",
        modules: [{ key: "relay", level: entry.level }],
        isOwner: false,
        isActive: true,
        tokenVersion: 0,
        inviteTokenHash: invite.hash,
        inviteExpiresAt: invite.expiresAt,
        createdAt: now,
        updatedAt: now,
      });
      people[entry.relayId] = { id: String(insertedId), name: entry.relayName };
      links.push(`${entry.relayEmail}: ${inviteLink(invite.token)}`);
    }

    const result = convertRelay(requests, people);
    const profiles = [...matched, ...invited]
      .filter((entry) => entry.level === "edit" && entry.role === "senior")
      .map((entry) => ({ _id: people[entry.relayId].id, role: "senior", createdAt: new Date(), updatedAt: new Date() }));
    if (services.length) await target.collection(COLLECTIONS.services).insertMany(services);
    if (result.requests.length) await target.collection(COLLECTIONS.requests).insertMany(result.requests);
    if (profiles.length) await target.collection(COLLECTIONS.profiles).insertMany(profiles);

    log(`Done. ${services.length} services, ${result.requests.length} requests, ${profiles.length} senior roles, ${matched.length} people given access, ${invited.length} invited.`);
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

module.exports = { main, parseOptions, COLLECTIONS };
