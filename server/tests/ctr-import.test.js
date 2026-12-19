const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const mongoose = require("mongoose");
const { proposeCtrMap, checkCtrMap, convertCtr, remapIds } = require("../utils/ctrImport");
const { parseOptions, main } = require("../scripts/importCtr");
const { decryptSecret, parseKey } = require("../modules/ctr/utils/secretFields");

const { ObjectId } = mongoose.Types;
// Set CTR_TEST_MONGO_URI to a throwaway local database to run the end-to-end import.
const TEST_URI = process.env.CTR_TEST_MONGO_URI;

const oldUsers = [
  { _id: "c-admin", fullName: "Riya Admin", username: "riya", email: "Riya@Example.test", role: "admin", isActive: true },
  { _id: "c-sam", fullName: "Sam Staff", username: "sam.s", email: "", role: "employee", isActive: true },
  { _id: "c-tara", fullName: "Tara Team", username: "tara", email: "", role: "employee", isActive: true },
  { _id: "c-gone", fullName: "Gone Person", username: "gone", email: "gone@example.test", role: "employee", isActive: false },
];
const hubUsers = [
  { _id: "h-riya", name: "Riya A.", email: "riya@example.test", role: "admin" },
  { _id: "h-sam", name: "Samuel", email: "sam@example.test", username: "sam.s", role: "employee", modules: [{ key: "content", level: "edit" }] },
  { _id: "h-client", name: "Tara Team", email: "client@example.test", role: "client" },
];

test("old CTR accounts are matched by email, then login, then name; inactive ones are skipped", () => {
  const map = proposeCtrMap(oldUsers, hubUsers);
  const by = Object.fromEntries(map.map((entry) => [entry.ctrId, entry]));
  assert.deepEqual([by["c-admin"].action, by["c-admin"].hubUserId, by["c-admin"].matchedBy, by["c-admin"].level], ["match", "h-riya", "email", "manage"]);
  assert.deepEqual([by["c-sam"].hubUserId, by["c-sam"].matchedBy, by["c-sam"].level], ["h-sam", "login", "edit"]);
  assert.deepEqual([by["c-tara"].action, by["c-tara"].hubUserId], ["invite", null]); // the client with the same name is never matched
  assert.equal(by["c-gone"].action, "skip");
  // Tara has no email in the old app, so the invite needs one before the map is ready.
  assert.match(checkCtrMap(map, hubUsers).join(" "), /tara: an invite needs a valid ctrEmail/);
  by["c-tara"].ctrEmail = "tara@example.test";
  assert.deepEqual(checkCtrMap(map, hubUsers), []);
});

test("a reviewed map is checked before anything is written", () => {
  const map = proposeCtrMap(oldUsers, hubUsers).map((entry) => ({ ...entry }));
  const entry = (id) => map.find((item) => item.ctrId === id);
  entry("c-sam").hubUserId = "h-riya";
  entry("c-tara").ctrEmail = "sam@example.test";
  entry("c-admin").level = "boss";
  const problems = checkCtrMap(map, hubUsers);
  assert.ok(problems.some((problem) => /used twice/.test(problem)));
  assert.ok(problems.some((problem) => /already uses/.test(problem)));
  assert.ok(problems.some((problem) => /view, edit or manage/.test(problem)));
  assert.match(checkCtrMap([{ ctrId: "x", action: "match", hubUserId: "h-client", level: "edit" }], hubUsers)[0], /client account/);
});

test("every reference to an old account moves to the hub account; passwords are encrypted", () => {
  const oldId = new ObjectId();
  const hubId = new ObjectId();
  const other = new ObjectId();
  const key = crypto.randomBytes(32);
  const encrypt = (value) => require("../modules/ctr/utils/secretFields").encryptSecret(value, key);
  const { collections, counts } = convertCtr({
    redditaccounts: [{ _id: other, ownerEmployeeId: oldId, password1: "p1", password2: "", when: new Date(0) }],
    quoraaccounts: [{ _id: new ObjectId(), ownerEmployeeId: oldId, archivedBy: null, password1: "q1", password2: "q2" }],
    taskexecutions: [{ _id: new ObjectId(), employeeId: oldId, accountId: other, history: [{ by: oldId }] }],
    platformaccounts: [{ _id: new ObjectId(), ownerUserId: oldId, devPlatformPasswordEncrypted: "plain" }],
  }, { ids: new Map([[oldId.toHexString(), hubId.toHexString()]]), encrypt, ObjectId });
  const [reddit] = collections.redditaccounts;
  assert.ok(reddit.ownerEmployeeId.equals(hubId));
  assert.ok(reddit._id.equals(other)); // other ids are untouched
  assert.ok(reddit.when instanceof Date);
  assert.equal(decryptSecret(reddit.password1, key), "p1");
  assert.equal(reddit.password2, "");
  assert.ok(collections.taskexecutions[0].employeeId.equals(hubId));
  assert.ok(collections.taskexecutions[0].history[0].by.equals(hubId));
  assert.equal(collections.platformaccounts[0].devPlatformPasswordEncrypted, null);
  assert.deepEqual(counts, { encrypted: 3, dropped: 1 });
  assert.deepEqual(remapIds({ a: [1, "x", null] }, new Map(), ObjectId), { a: [1, "x", null] });
});

test("the import command needs every database named", () => {
  assert.throws(() => parseOptions(["--database", "core"]), /--source-database is required/);
  assert.throws(() => parseOptions(["--database", "core", "--source-database", "old", "--ctr-database", "new"]), /--map is required/);
  assert.throws(() => parseOptions(["--bogus"]), /Unknown argument/);
  assert.deepEqual(parseOptions(["--database", "core", "--source-database", "old", "--ctr-database", "new", "--map", "m.json", "--apply"]), { database: "core", sourceDatabase: "old", ctrDatabase: "new", map: "m.json", apply: true });
});

test("end-to-end import on a throwaway database", { skip: !TEST_URI && "set CTR_TEST_MONGO_URI to run" }, async (t) => {
  assert.ok(/127\.0\.0\.1|localhost/.test(TEST_URI), "CTR_TEST_MONGO_URI must be a local database");
  const client = await mongoose.createConnection(TEST_URI).asPromise();
  const names = { core: "ctr_import_core", old: "ctr_import_old", next: "ctr_import_new" };
  const db = (name) => client.useDb(name).db;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ctr-import-"));
  t.after(async () => {
    for (const name of Object.values(names)) await db(name).dropDatabase();
    await client.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  for (const name of Object.values(names)) await db(name).dropDatabase();

  const riya = new ObjectId(); const samOld = new ObjectId(); const goneOld = new ObjectId(); const taraOld = new ObjectId();
  const hubRiya = new ObjectId();
  await db(names.core).collection("users").insertMany([
    { _id: hubRiya, name: "Riya A.", email: "riya@example.test", role: "admin", isActive: true, modules: [] },
    { _id: new ObjectId(), name: "Sam Staff", email: "sam@example.test", role: "employee", isActive: true },
  ]);
  await db(names.old).collection("users").insertMany([
    { _id: riya, fullName: "Riya Admin", username: "riya", email: "riya@example.test", role: "admin", passwordHash: "$2b$old", tokenVersion: 3, isActive: true },
    { _id: samOld, fullName: "Sam Staff", username: "sam", role: "employee", passwordHash: "$2b$old", isActive: true },
    { _id: taraOld, fullName: "Tara Team", username: "tara", role: "employee", passwordHash: "$2b$old", isActive: true },
    { _id: goneOld, fullName: "Gone Person", username: "gone", role: "employee", passwordHash: "$2b$old", isActive: false },
  ]);
  const account = new ObjectId();
  await db(names.old).collection("redditaccounts").insertOne({ _id: account, ownerEmployeeId: samOld, userId: "R1", name1: "a", email1: "a@x.test", password1: "secret-1", name2: "b", email2: "b@x.test", password2: "secret-2" });
  await db(names.old).collection("taskexecutions").insertMany([{ employeeId: goneOld, accountId: account, taskId: "daily_ctr" }, { employeeId: samOld, accountId: account, taskId: "daily_ctr" }]);
  await db(names.old).collection("instagramaccounts").createIndex({ userId: 1 }, { unique: true });

  const key = crypto.randomBytes(32).toString("hex");
  const env = { MIGRATION_MONGO_URI: TEST_URI, MIGRATION_CTR_SOURCE_URI: TEST_URI, MIGRATION_CTR_URI: TEST_URI, CTR_ENCRYPTION_KEY: key };
  const mapFile = path.join(dir, "ctr-map.json");
  const args = ["--database", names.core, "--source-database", names.old, "--ctr-database", names.next, "--map", mapFile];
  const lines = [];
  const log = (line) => lines.push(line);

  await main(args, { env, log }); // writes the proposal only
  const map = JSON.parse(fs.readFileSync(mapFile, "utf8"));
  assert.equal(await db(names.next).collection("users").countDocuments(), 0);
  const entry = (login) => map.find((item) => item.ctrLogin === login);
  assert.equal(entry("riya").action, "match");
  assert.equal(entry("sam").matchedBy, "name");
  assert.equal(entry("gone").action, "skip");
  entry("tara").ctrEmail = "tara@example.test";
  fs.writeFileSync(mapFile, JSON.stringify(map));

  await main(args, { env, log }); // dry run
  assert.ok(lines.some((line) => /2 platform passwords will be stored encrypted/.test(line)));
  assert.equal(await db(names.next).collection("redditaccounts").countDocuments(), 0);

  await main([...args, "--apply"], { env, log });
  const hubSam = await db(names.core).collection("users").findOne({ email: "sam@example.test" });
  assert.deepEqual(hubSam.modules, [{ key: "content", level: "edit" }, { key: "ctr", level: "edit" }]);
  assert.deepEqual((await db(names.core).collection("users").findOne({ _id: hubRiya })).modules, [{ key: "ctr", level: "manage" }]);
  const tara = await db(names.core).collection("users").findOne({ email: "tara@example.test" });
  assert.ok(tara.inviteTokenHash);
  assert.ok(lines.some((line) => line.startsWith("  tara@example.test: ")));

  const reddit = await db(names.next).collection("redditaccounts").findOne({});
  assert.ok(reddit.ownerEmployeeId.equals(hubSam._id));
  assert.equal(decryptSecret(reddit.password1, parseKey(key)), "secret-1");
  const marks = await db(names.next).collection("taskexecutions").find({}).toArray();
  assert.ok(marks.some((mark) => mark.employeeId.equals(goneOld))); // kept by name
  assert.ok(marks.some((mark) => mark.employeeId.equals(hubSam._id)));
  const people = await db(names.next).collection("users").find({}).toArray();
  assert.equal(people.length, 4);
  assert.ok(people.every((p) => p.passwordHash === undefined && p.tokenVersion === undefined));
  assert.deepEqual(people.find((p) => p._id.equals(goneOld)) && [people.find((p) => p._id.equals(goneOld)).isActive, people.find((p) => p._id.equals(goneOld)).hubAccount], [false, false]);
  assert.ok((await db(names.next).collection("instagramaccounts").indexes()).some((index) => index.unique && index.key.userId === 1));

  // Running again is refused: the invited account now exists, and the new database has data.
  await assert.rejects(main([...args, "--apply"], { env, log }), /already uses tara@example.test/);
  entry("tara").action = "skip";
  fs.writeFileSync(mapFile, JSON.stringify(map));
  const before = await db(names.next).collection("redditaccounts").countDocuments();
  await assert.rejects(main([...args, "--apply"], { env, log }), /already holds data/);
  assert.equal(await db(names.next).collection("redditaccounts").countDocuments(), before);
});
