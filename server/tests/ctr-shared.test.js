const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const bcrypt = require("bcryptjs");
const requireModule = require("../middleware/requireModule");
const { moduleLevel } = require("../utils/moduleAccess");

// Shared database mode (CTR_SHARED_DB=true): the hub and the old CTR app use
// one database. Needs MongoDB: set CTR_TEST_MONGO_URI to a throwaway database
// (never a live one); it drops that database when done.
const TEST_URI = process.env.CTR_TEST_MONGO_URI;

const hub = {
  owner: { _id: "64d000000000000000000001", name: "Prakash Owner", username: "admin", email: "", role: "admin", isOwner: true, modules: [] },
  riya: { _id: "64d000000000000000000002", name: "Riya Staff", username: "riya.hub", email: "Riya@Example.test", role: "employee", modules: [{ key: "ctr", level: "edit" }] },
  sam: { _id: "64d000000000000000000003", name: "Sam New", username: "sam", email: "sam@example.test", role: "employee", modules: [{ key: "ctr", level: "view" }] },
};

test("shared database: people are linked to the old app's logins, which stay as they were", { skip: !TEST_URI && "set CTR_TEST_MONGO_URI to run" }, async (t) => {
  process.env.CTR_SHARED_DB = "true";
  const { createCtrRouter, connectCtr, mongoose } = require("../modules/ctr");
  assert.equal(await connectCtr(TEST_URI, { encryptionKey: "" }), true, "shared mode starts without an encryption key");
  t.after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    delete process.env.CTR_SHARED_DB;
  });
  const db = mongoose.connection.db;
  await db.collection("users").createIndex({ username: 1 }, { unique: true });

  // The old app's own logins.
  const old = {
    admin: { fullName: "Old Admin", username: "admin", email: "boss@example.test", passwordHash: await bcrypt.hash("old-pass", 4), role: "admin", isActive: true },
    riya: { fullName: "Riya (old app)", username: "riya", email: "riya@example.test", passwordHash: await bcrypt.hash("riya-pass", 4), role: "employee", isActive: true },
    other: { fullName: "Sam Other", username: "sam", email: "someone@example.test", passwordHash: await bcrypt.hash("x", 4), role: "employee", isActive: true, hubUserId: "64d0000000000000000000ff" },
  };
  for (const login of Object.values(old)) login._id = (await db.collection("users").insertOne({ ...login })).insertedId;
  await db.collection("redditaccounts").insertOne({ username: "old_reddit", password1: "plain-1", password2: "plain-2", addedBy: old.riya._id });

  const app = (user) => {
    const server = express();
    server.use("/api/m/ctr", (req, _res, next) => { req.user = { _id: user._id, name: user.name, role: user.role, isOwner: user.isOwner, modules: user.modules }; next(); }, requireModule("ctr"),
      createCtrRouter({ listPeople: async () => Object.values(hub), findPerson: async (id) => Object.values(hub).find((p) => p._id === String(id)) || null, levelOf: (u) => moduleLevel(u, "ctr") }));
    const listening = server.listen(0, "127.0.0.1");
    t.after(() => new Promise((resolve) => listening.close(resolve)));
    return async (path, method = "GET", body) => {
      await new Promise((resolve) => (listening.listening ? resolve() : listening.once("listening", resolve)));
      const response = await fetch(`http://127.0.0.1:${listening.address().port}/api/m/ctr${path}`, { method, headers: { "content-type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
      return { status: response.status, body: await response.json() };
    };
  };
  const owner = app(hub.owner);
  const riya = app(hub.riya);
  const sam = app(hub.sam);

  // Owner → old "admin" by username; Riya → old "riya" by email (case ignored);
  // Sam → a new login, since the old "sam" is linked to someone else.
  const me = await owner("/me");
  assert.equal(me.status, 200);
  assert.equal(me.body.user._id, String(old.admin._id));
  assert.equal((await riya("/me")).body.user._id, String(old.riya._id));
  const samMe = await sam("/me");
  assert.equal(samMe.status, 200);
  const created = await db.collection("users").findOne({ hubUserId: hub.sam._id });
  assert.equal(samMe.body.user._id, String(created._id));
  assert.equal(created.username, "sam.hub", "a taken username gets a .hub ending");
  assert.equal(created.fullName, "Sam New");
  assert.ok(created.passwordHash?.startsWith("$2"), "the old app's required password hash is set");
  assert.equal(await bcrypt.compare("", created.passwordHash), false);

  // Asking again reuses the link; no duplicates.
  await sam("/me");
  assert.equal(await db.collection("users").countDocuments(), 4);

  // The old logins keep their name, role, status and password.
  const admin = await db.collection("users").findOne({ _id: old.admin._id });
  assert.deepEqual([admin.fullName, admin.role, admin.isActive, admin.hubUserId], ["Old Admin", "admin", true, hub.owner._id]);
  assert.equal(await bcrypt.compare("old-pass", admin.passwordHash), true);
  assert.equal((await db.collection("users").findOne({ _id: old.other._id })).hubUserId, "64d0000000000000000000ff", "a login linked to someone else is never taken over");

  // Passwords stay readable by the old app: existing ones read back, new ones are stored as typed.
  const list = await owner("/reddit-accounts");
  assert.equal(list.status, 200);
  assert.ok(JSON.stringify(list.body).includes("plain-1"));
  const { RedditAccount } = { RedditAccount: require("../modules/ctr/models/RedditAccount") };
  await RedditAccount.updateOne({ username: "old_reddit" }, { $set: { password1: "changed-1" } });
  assert.equal((await db.collection("redditaccounts").findOne({ username: "old_reddit" })).password1, "changed-1");

  // Viewers still never see platform passwords.
  assert.equal(JSON.stringify((await sam("/reddit-accounts")).body).includes("plain-2"), false);
});
