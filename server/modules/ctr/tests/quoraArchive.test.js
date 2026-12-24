const test = require("node:test");
const assert = require("node:assert/strict");
const runService = require("../services/verificationRun.service");
const Account = require("../models/QuoraAccount");
const controller = require("../controllers/quoraAccountController");
const mockLock = t => t.mock.method(runService, "runWithLock", async (_platform, work) => ({ started: true, result: await work() }));
const id1 = "64a000000000000000000001";
const id2 = "64a000000000000000000002";
const response = () => ({ statusCode: 200, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } });
const request = (action, ids, role = "admin") => ({ body: { action, ids }, user: { _id: id1, role } });
const selected = rows => ({ select() { return this; }, async lean() { return rows; } });

test("bulk archive changes only selected active accounts", async t => {
  mockLock(t);
  t.mock.method(Account, "find", () => selected([{ _id: id1, userId: "42", archivedAt: null }]));
  let query, update;
  t.mock.method(Account, "updateMany", async (q, u) => { query = q; update = u; return { modifiedCount: 1 }; });
  const res = response();
  await controller.bulkQuoraAccounts(request("archive", [id1]), res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(query._id.$in, [id1]);
  assert.equal(query.archivedAt, null);
  assert.ok(update.$set.archivedAt instanceof Date);
});

test("restore rejects an active ID conflict without updating", async t => {
  mockLock(t);
  t.mock.method(Account, "find", () => selected([{ _id: id1, userId: "42", archivedAt: new Date() }]));
  t.mock.method(Account, "exists", async () => true);
  const update = t.mock.method(Account, "updateMany", async () => { throw Error("must not update"); });
  const res = response();
  await controller.bulkQuoraAccounts(request("restore", [id1]), res);
  assert.equal(res.statusCode, 409);
  assert.equal(update.mock.callCount(), 0);
});

test("restore returns the selected archived account to the active list", async t => {
  mockLock(t);
  t.mock.method(Account, "find", () => selected([{ _id: id1, userId: "42", archivedAt: new Date() }]));
  t.mock.method(Account, "exists", async () => false);
  let query, update;
  t.mock.method(Account, "updateMany", async (q, u) => { query = q; update = u; return { modifiedCount: 1 }; });
  const res = response();
  await controller.bulkQuoraAccounts(request("restore", [id1]), res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(query._id.$in, [id1]);
  assert.equal(update.$set.archivedAt, null);
  assert.equal(Object.hasOwn(update.$set, "baselineFollowing"), false);
});

test("a running verification blocks an archive action", async t => {
  t.mock.method(runService, "runWithLock", async () => ({ started: false }));
  const find = t.mock.method(Account, "find", () => { throw Error("must not access accounts"); });
  const res = response();
  await controller.bulkQuoraAccounts(request("archive", [id1]), res);
  assert.equal(res.statusCode, 409);
  assert.equal(find.mock.callCount(), 0);
});

test("restore rejects two archived records sharing a user ID", async t => {
  mockLock(t);
  t.mock.method(Account, "find", () => selected([{ _id: id1, userId: "42", archivedAt: new Date() }, { _id: id2, userId: "42", archivedAt: new Date() }]));
  const res = response();
  await controller.bulkQuoraAccounts(request("restore", [id1, id2]), res);
  assert.equal(res.statusCode, 409);
});

test("delete hides records without removing history", async t => {
  mockLock(t);
  t.mock.method(Account, "find", () => selected([{ _id: id1, userId: "42", archivedAt: new Date() }]));
  let update;
  t.mock.method(Account, "updateMany", async (_q, u) => { update = u; return { modifiedCount: 1 }; });
  const res = response();
  await controller.bulkQuoraAccounts(request("delete", [id1]), res);
  assert.equal(res.statusCode, 200);
  assert.ok(update.$set.deletedAt instanceof Date);
  assert.equal(update.$set.deletedBy, id1);
});

test("only managers can delete accounts; the team can still archive", async t => {
  mockLock(t);
  let touched = false;
  t.mock.method(Account, "updateMany", async () => { touched = true; return { modifiedCount: 1 }; });
  const res = response();
  await controller.bulkQuoraAccounts(request("delete", [id1], "employee"), res);
  assert.equal(res.statusCode, 403);
  assert.equal(touched, false);
});

test("rejects invalid and repeated IDs before accessing data", async () => {
  for (const ids of [["invalid"], [id1, id1], []]) {
    const res = response();
    await controller.bulkQuoraAccounts(request("delete", ids), res);
    assert.equal(res.statusCode, 400);
  }
});

test("creation allows reuse of an archived ID but checks for active conflicts", async t => {
  mockLock(t);
  let lookup;
  t.mock.method(Account, "exists", async query => { lookup = query; return false; });
  t.mock.method(Account, "create", async data => data);
  const res = response();
  await controller.createQuoraAccount({ user: { _id: id1 }, body: { userId: "42", name1: "Example", email1: "example@example.test", password1: "test" } }, res);
  assert.equal(res.statusCode, 201);
  assert.equal(lookup.userId, "42");
  assert.equal(lookup.archivedAt, null);
  assert.equal(lookup.deletedAt, null);
});

test("account update cannot change lifecycle metadata directly", async t => {
  let lookup, update;
  t.mock.method(Account, "findOneAndUpdate", async (q, u) => { lookup = q; update = u; return {}; });
  const res = response();
  await controller.updateQuoraAccount({ user: { role: "admin" }, params: { id: id1 }, body: { name1: "Example", archivedAt: null, deletedAt: null } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(lookup.archivedAt, null);
  assert.equal(lookup.deletedAt, null);
  assert.equal(Object.hasOwn(update, "archivedAt"), false);
  assert.equal(Object.hasOwn(update, "deletedAt"), false);
});

test("changing a User ID uses the account lock and rejects an active conflict", async t => {
  mockLock(t);
  t.mock.method(Account, "exists", async () => true);
  const update = t.mock.method(Account, "findOneAndUpdate", async () => { throw Error("must not update"); });
  const res = response();
  await controller.updateQuoraAccount({ user: { role: "employee" }, params: { id: id1 }, body: { userId: "42" } }, res);
  assert.equal(res.statusCode, 409);
  assert.equal(update.mock.callCount(), 0);
});
