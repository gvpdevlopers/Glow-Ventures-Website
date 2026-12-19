const test = require("node:test");
const assert = require("node:assert/strict");
const runs = require("../services/verificationRun.service");
const Claim = require("../models/TaskExecution");
const QuoraCheck = require("../models/QuoraCTRCheck");
const InstagramCheck = require("../models/InstagramCTRCheck");
const RedditCheck = require("../models/RedditCTRCheck");
const { undoSharedClaim } = require("../services/undoSharedClaim.service");
const id = "64a000000000000000000001", accountId = "64a000000000000000000002";
const lean = result => ({ lean: async () => result });
const setup = t => {
  t.mock.method(runs, "runWithLock", async (_platform, work) => ({ started: true, result: await work() }));
  t.mock.method(Claim, "findOne", () => lean({ _id: id }));
  t.mock.method(Claim, "exists", async () => false);
};
test("undo removes only today's selected unverified Quora profile claim", async t => {
  setup(t); let checkQuery; t.mock.method(QuoraCheck, "findOne", q => { checkQuery = q; return lean(null); });
  let filter; t.mock.method(Claim, "deleteOne", async q => { filter = q; return { deletedCount: 1 }; });
  const result = await undoSharedClaim({ claimId: id, accountId, platform: "quora", profile: 1 });
  assert.equal(result.status, 200); assert.equal(filter.taskId, "daily_ctr_quora_profile_1"); assert.equal(filter._id, id);
  assert.deepEqual(checkQuery.$or[1], { "profileResults.profile1": { $exists: true, $ne: null } });
});
test("duplicate claims must be reviewed rather than partially undone", async t => {
  t.mock.method(runs, "runWithLock", async (_platform, work) => ({ started: true, result: await work() }));
  t.mock.method(Claim, "findOne", () => lean({ _id: id }));
  t.mock.method(Claim, "exists", async () => true);
  const del = t.mock.method(Claim, "deleteOne", async () => { throw Error("must not delete"); });
  const result = await undoSharedClaim({ claimId: id, accountId, platform: "quora", profile: 1 });
  assert.equal(result.status, 409); assert.match(result.message, /Multiple marks/); assert.equal(del.mock.callCount(), 0);
});
test("undo refuses a Quora profile once a verification was attempted", async t => {
  setup(t); t.mock.method(QuoraCheck, "findOne", () => lean({ claimMode: "profile", profileResults: { profile1: { status: "unavailable" } } }));
  const del = t.mock.method(Claim, "deleteOne", async () => { throw Error("must not delete"); });
  const result = await undoSharedClaim({ claimId: id, accountId, platform: "quora", profile: 1 });
  assert.equal(result.status, 409); assert.equal(del.mock.callCount(), 0);
});
test("undo refuses Instagram when a verification record exists", async t => {
  setup(t); t.mock.method(InstagramCheck, "findOne", () => lean({ status: "done" }));
  assert.equal((await undoSharedClaim({ claimId: id, accountId, platform: "instagram" })).status, 409);
});
test("undo is blocked while verification holds the platform lock", async t => {
  t.mock.method(runs, "runWithLock", async () => ({ started: false }));
  assert.equal((await undoSharedClaim({ claimId: id, accountId, platform: "quora", profile: 1 })).status, 409);
});
test("Reddit undo deletes only a pending and unverified claim", async t => {
  t.mock.method(runs, "runWithLock", async (_platform, work) => ({ started: true, result: await work() }));
  t.mock.method(RedditCheck, "exists", async () => false);
  let filter; t.mock.method(RedditCheck, "deleteOne", async q => { filter = q; return { deletedCount: 1 }; });
  assert.equal((await undoSharedClaim({ claimId: id, accountId, platform: "reddit" })).status, 200);
  assert.equal(filter.status, "pending"); assert.equal(filter.verifiedAt, null);
});
test("old shared Quora claims cannot be removed through a profile undo", async t => {
  t.mock.method(runs, "runWithLock", async (_platform, work) => ({ started: true, result: await work() }));
  let filter; t.mock.method(Claim, "findOne", q => { filter = q; return lean(null); });
  assert.equal((await undoSharedClaim({ claimId: id, accountId, platform: "quora", profile: 2 })).status, 409);
  assert.equal(filter.taskId, "daily_ctr_quora_profile_2");
});
