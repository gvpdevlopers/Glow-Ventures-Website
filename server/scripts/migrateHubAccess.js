// Explicit operator command; never loads application .env or uses its connection.
// Gives today's accounts their Glow Hub module access and sets the first owner.
//
//   MIGRATION_MONGO_URI=... node scripts/migrateHubAccess.js --database NAME [--owner EMAIL_OR_USERNAME] [--apply]
//
// Without --apply it only prints what would change. See Docs/hub-phase-0.md.
const mongoose = require("mongoose");
const { planHubAccess } = require("../utils/hubAccessMigration");

const help = "--database NAME [--owner EMAIL_OR_USERNAME] [--apply]. Set MIGRATION_MONGO_URI separately. Without --apply, nothing is written.";

function parseOptions(args) {
  const options = {};
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (key === "--apply") { options.apply = true; continue; }
    if (key !== "--database" && key !== "--owner") throw new Error(`Unknown argument ${key}. ${help}`);
    const value = args[++i];
    if (!value || value.startsWith("--")) throw new Error(`${key} needs a value. ${help}`);
    options[key.slice(2)] = value;
  }
  if (!/^[a-zA-Z0-9_-]{1,63}$/.test(options.database || "")) throw new Error(`--database is required. ${help}`);
  return options;
}

async function main(args = process.argv.slice(2), { env = process.env, log = console.log } = {}) {
  if (!args.length || args.includes("--help")) { log(help); return; }
  const options = parseOptions(args);
  if (!env.MIGRATION_MONGO_URI) throw new Error("Set MIGRATION_MONGO_URI to the target cluster.");

  const connection = await mongoose.createConnection(env.MIGRATION_MONGO_URI, { dbName: options.database }).asPromise();
  try {
    const users = connection.db.collection("users");
    const all = await users.find({}, { projection: { email: 1, username: 1, role: 1, isActive: 1, isOwner: 1, modules: 1 } }).toArray();
    const changes = planHubAccess(all, options.owner);

    log(`${options.apply ? "Applying" : "Dry run"} on database "${options.database}": ${all.length} accounts, ${changes.length} to change.`);
    for (const change of changes) log(`  ${change.role.padEnd(8)} ${change.label}: ${JSON.stringify(change.set)}`);
    if (!options.apply) { log("Nothing written. Add --apply to make these changes."); return; }

    for (const change of changes) {
      await users.updateOne({ _id: change._id }, { $set: change.set });
    }
    log(`Done. ${changes.length} accounts updated.`);
  } finally {
    await connection.close();
  }
}

if (require.main === module) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}

module.exports = { main, parseOptions };
