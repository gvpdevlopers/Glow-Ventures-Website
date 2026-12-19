const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const express = require("express");
const requireModule = require("../middleware/requireModule");
const { moduleLevel } = require("../utils/moduleAccess");
const { getModule } = require("../modules/registry");
const secrets = require("../modules/ctr/utils/secretFields");
const { createPeopleMirror } = require("../modules/ctr/people");

// The full flow needs MongoDB. Set CTR_TEST_MONGO_URI to a throwaway database
// (never a live one) to run it; it drops that database when done.
const TEST_URI = process.env.CTR_TEST_MONGO_URI;
const KEY = crypto.randomBytes(32).toString("hex");

const person = (id, name, level, extra = {}) => ({ _id: id, name, email: `${name.split(" ")[0].toLowerCase()}@example.test`, role: "employee", modules: level ? [{ key: "ctr", level }] : [], ...extra });
const ids = { admin: "64c000000000000000000001", staff: "64c000000000000000000002", viewer: "64c000000000000000000003", none: "64c000000000000000000004" };
const admin = person(ids.admin, "Riya Admin", "manage");
const staff = person(ids.staff, "Sam Staff", "edit");
const viewer = person(ids.viewer, "Vic Viewer", "view");
const outsider = person(ids.none, "Olga Outside", null, { modules: [{ key: "content", level: "edit" }] });
let people = [admin, staff, viewer, outsider];

const buildApp = async (user) => {
  const { createCtrRouter } = require("../modules/ctr");
  const app = express();
  app.use("/api/m/ctr", (req, res, next) => { req.user = { ...user }; next(); }, requireModule("ctr"),
    createCtrRouter({ listPeople: async () => people, levelOf: (u) => moduleLevel(u, "ctr") }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}/api/m/ctr`;
  const call = async (path, method = "GET", body) => {
    const response = await fetch(base + path, { method, headers: { "content-type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const type = response.headers.get("content-type") || "";
    return { status: response.status, body: type.includes("json") ? await response.json() : await response.text() };
  };
  return { call, close: () => new Promise((resolve) => server.close(resolve)) };
};

test("CTR Monitor is an active module with its own database setting", () => {
  const ctr = getModule("ctr");
  assert.equal(ctr.status, "active");
  assert.equal(ctr.dbEnv, "MONGODB_URI_CTR");
  assert.equal(ctr.paths.staff, "/m/ctr");
});

test("platform passwords are encrypted with AES-256-GCM and read back only with the key", () => {
  const key = secrets.parseKey(KEY);
  const stored = secrets.encryptSecret("hunter2!", key);
  assert.match(stored, /^enc:v1:/);
  assert.notEqual(secrets.encryptSecret("hunter2!", key), stored); // fresh IV each time
  assert.equal(secrets.decryptSecret(stored, key), "hunter2!");
  assert.equal(secrets.decryptSecret(stored, crypto.randomBytes(32)), ""); // wrong key: nothing, never ciphertext
  assert.equal(secrets.decryptSecret(stored, null), "");
  assert.equal(secrets.decryptSecret("plain-old", key), "plain-old"); // values from before encryption
  assert.equal(secrets.encryptSecret(stored, key), stored); // never encrypted twice
  assert.equal(secrets.encryptSecret("", key), "");
  const tampered = `${stored.slice(0, -4)}AAAA`;
  assert.equal(secrets.decryptSecret(tampered, key), "");
  assert.throws(() => secrets.encryptSecret("x", null), /CTR_ENCRYPTION_KEY/);
  assert.throws(() => secrets.parseKey("too-short"), /32 bytes/);
  assert.equal(secrets.parseKey(crypto.randomBytes(32).toString("base64")).length, 32);
  assert.equal(secrets.parseKey(""), null);
});

test("view-only bodies lose every platform password, however deep", () => {
  const { withoutPasswords } = require("../modules/ctr");
  const body = [{ name1: "a", password1: "p1", password2: "p2", nested: { password: "x", link: "l" } }, { devPlatformPasswordEncrypted: "d" }];
  assert.deepEqual(withoutPasswords(body), [{ name1: "a", password1: "", password2: "", nested: { password: "", link: "l" } }, { devPlatformPasswordEncrypted: "" }]);
});

test("the people mirror copies hub names and CTR roles, and marks people who lose access inactive", async () => {
  const writes = [];
  const model = {
    bulkWrite: async (ops) => { writes.push(["bulk", ops]); },
    updateMany: async (filter, update) => { writes.push(["many", filter, update]); },
    updateOne: async (filter, update) => { writes.push(["one", filter, update]); },
  };
  let clock = 0;
  const mirror = createPeopleMirror({ listPeople: async () => [admin, staff, viewer, outsider], levelOf: (u) => moduleLevel(u, "ctr"), model, now: () => clock });
  clock = 120000;
  await mirror.refresh();
  const [, ops] = writes[0];
  assert.deepEqual(ops.map((op) => [String(op.updateOne.filter._id), op.updateOne.update.$set.role, op.updateOne.update.$set.level]), [[ids.admin, "admin", "manage"], [ids.staff, "employee", "edit"], [ids.viewer, "employee", "view"]]);
  assert.equal(ops[1].updateOne.update.$set.username, "sam@example.test");
  assert.deepEqual(writes[1][1]._id.$nin.map(String), [ids.admin, ids.staff, ids.viewer]);
  await mirror.refresh();
  assert.equal(writes.length, 2); // at most once a minute

  const me = await mirror.current(staff);
  assert.deepEqual([me.fullName, me.role, me.level], ["Sam Staff", "employee", "edit"]);
  await mirror.current(staff);
  assert.equal(writes.filter(([kind]) => kind === "one").length, 1); // cached
  await mirror.current({ ...staff, name: "Sam S." });
  assert.equal(writes.filter(([kind]) => kind === "one").length, 2); // a rename is copied at once
});

test("people without CTR are refused; viewers cannot change anything; no key or database means 503", async () => {
  const none = await buildApp(outsider);
  try { assert.equal((await none.call("/me")).status, 403); } finally { await none.close(); }
  const read = await buildApp(viewer);
  try {
    assert.equal((await read.call("/reddit-accounts", "POST", {})).status, 403);
    assert.equal((await read.call("/health")).status, 200);
    if (!TEST_URI) assert.equal((await read.call("/me")).status, 503);
  } finally { await read.close(); }
});

test("full flow on a throwaway database", { skip: !TEST_URI && "set CTR_TEST_MONGO_URI to run" }, async (t) => {
  const ctr = require("../modules/ctr");
  const mongoose = require("../modules/ctr/db/mongoose");
  assert.ok(/127\.0\.0\.1|localhost/.test(TEST_URI), "CTR_TEST_MONGO_URI must be a local database");
  assert.equal(await ctr.connectCtr(TEST_URI, { encryptionKey: "" }), false); // no key: stays offline
  assert.equal(await ctr.connectCtr(TEST_URI, { encryptionKey: KEY }), true);
  t.after(async () => { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); });
  await mongoose.connection.dropDatabase();

  const apps = Object.fromEntries(await Promise.all(Object.entries({ admin, staff, viewer }).map(async ([key, user]) => [key, await buildApp(user)])));
  t.after(() => Promise.all(Object.values(apps).map((app) => app.close())));

  assert.deepEqual((await apps.staff.call("/me")).body.user, { _id: ids.staff, fullName: "Sam Staff", role: "employee", level: "edit" });
  assert.equal((await apps.admin.call("/me")).body.user.role, "admin");

  // Staff add a Reddit account; its passwords are stored encrypted.
  const added = await apps.staff.call("/reddit-accounts", "POST", { userId: "R1", name1: "u1", email1: "u1@example.test", password1: "first-pass", name2: "u2", email2: "u2@example.test", password2: "second-pass" });
  assert.equal(added.status, 201);
  assert.equal(added.body.password1, "first-pass");
  assert.equal(added.body.id, undefined); // same shape as the old app
  const raw = await mongoose.connection.db.collection("redditaccounts").findOne({});
  assert.match(raw.password1, /^enc:v1:/);
  assert.match(raw.password2, /^enc:v1:/);
  assert.ok(!JSON.stringify(raw).includes("first-pass"));
  assert.equal(String(raw.ownerEmployeeId), ids.staff);

  // Edits re-encrypt; lists decrypt and name the owner from the hub.
  const edited = await apps.staff.call(`/reddit-accounts/${raw._id}`, "PUT", { password1: "changed-pass" });
  assert.equal(edited.body.password1, "changed-pass");
  assert.match((await mongoose.connection.db.collection("redditaccounts").findOne({})).password1, /^enc:v1:/);
  const list = (await apps.staff.call("/reddit-accounts")).body;
  assert.equal(list[0].password1, "changed-pass");
  assert.equal(list[0].ownerEmployeeId.fullName, "Sam Staff");
  const RedditAccount = require("../modules/ctr/models/RedditAccount");
  assert.equal((await RedditAccount.findById(raw._id).lean()).password2, "second-pass"); // lean reads decrypt too

  // Viewers see the list without passwords and cannot export.
  const seen = (await apps.viewer.call("/reddit-accounts")).body;
  assert.equal(seen[0].name1, "u1");
  assert.equal(seen[0].password1, "");
  assert.equal((await apps.viewer.call("/quora-accounts/export/csv")).status, 403);

  // CSV export is rows (the old app wrote Mongoose internals) with readable passwords for managers.
  assert.equal((await apps.staff.call("/reddit-accounts/export/csv")).status, 403);
  const csv = await apps.admin.call("/reddit-accounts/export/csv");
  assert.equal(csv.status, 200);
  assert.ok(csv.body.includes("changed-pass"));
  assert.ok(!csv.body.includes("$__"));

  // People are managed in the hub; the lists still work for screens that name people.
  const employees = (await apps.admin.call("/admin/employees")).body;
  assert.deepEqual(employees.map((p) => p.fullName).sort(), ["Sam Staff", "Vic Viewer"]);
  assert.equal((await apps.staff.call("/admin/employees")).status, 403);
  for (const [path, method] of [["/admin/employees", "POST"], [`/admin/employees/${ids.staff}/reset-password`, "PUT"], [`/admin/users/${ids.staff}`, "PUT"], [`/admin/employees/${ids.staff}`, "DELETE"]]) {
    const refused = await apps.admin.call(path, method, {});
    assert.equal(refused.status, 403);
    assert.match(refused.body.message, /Glow Hub/);
  }

  // Daily task marks are stored against the hub person.
  const marked = await apps.staff.call("/ctr/mark-done", "POST", { accountId: String(raw._id), platform: "reddit" });
  assert.equal(marked.status, 200);
  const today = (await apps.staff.call("/ctr/today")).body;
  assert.equal(today.length, 1);
  assert.equal(today[0].employeeId.fullName, "Sam Staff");

  // BHW checks had no sign-in check in the old app; here they need manage.
  assert.equal((await apps.staff.call("/admin/bhw/status")).status, 403);
  assert.notEqual((await apps.admin.call("/admin/bhw/status")).status, 403);

  // Someone who loses CTR access stays in the records, inactive.
  people = [admin, viewer, outsider];
  const User = require("../modules/ctr/models/User");
  const mirror = createPeopleMirror({ listPeople: async () => people, levelOf: (u) => moduleLevel(u, "ctr") });
  await mirror.syncAll();
  const sam = await User.findById(ids.staff).lean();
  assert.deepEqual([sam.fullName, sam.isActive, sam.level], ["Sam Staff", false, null]);
  people = [admin, staff, viewer, outsider];
});
