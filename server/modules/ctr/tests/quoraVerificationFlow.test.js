const test = require("node:test");
const assert = require("node:assert/strict");
process.env.APIFY_TOKEN ||= "test-token";
process.env.APIFY_QUORA_ACTOR_ID ||= "test-actor";
const accountModel = require("../models/QuoraAccount");
const checkModel = require("../models/QuoraCTRCheck");
const executionModel = require("../models/TaskExecution");
const apify = require("../services/quoraApify.service");
const servicePath = require.resolve("../services/quoraCTRVerify.service");

test("archived and deleted Quora accounts never run verification", async t => {
  let account = { _id: "account", archivedAt: new Date() };
  t.mock.method(accountModel, "findById", async () => account);
  let calls = 0;
  t.mock.method(apify, "fetchQuoraProfileData", async () => { calls++; });
  delete require.cache[servicePath];
  const { verifyQuoraCTR } = require(servicePath);
  assert.equal(await verifyQuoraCTR("account", "2026-11-19"), null);
  account = { _id: "account", deletedAt: new Date() };
  assert.equal(await verifyQuoraCTR("account", "2026-11-19"), null);
  assert.equal(calls, 0);
  delete require.cache[servicePath];
});

test("scheduled Quora verification selects only active accounts", async t => {
  t.mock.method(executionModel, "find", () => ({ select: () => ({ lean: async () => [{ accountId: "account" }] }) }));
  let query;
  t.mock.method(accountModel, "find", filter => { query = filter; return { select: () => ({ lean: async () => [] }) }; });
  const { runQuoraVerification } = require("../services/quoraVerificationRun.service");
  await runQuoraVerification({ businessDay: "2026-11-19" });
  assert.equal(query.archivedAt, null);
  assert.equal(query.deletedAt, null);
});

test("an account archived while its actor runs receives no result or baseline update", async t => {
  const account = { _id: "account", profileUrl: "https://www.quora.com/profile/One", baselineCapturedAt: new Date(), baselineFollowing: 1, baselineAnswers: 2, baselineQuestions: 3 };
  t.mock.method(accountModel, "findById", async () => account);
  t.mock.method(executionModel, "findOne", async query => query.taskId.endsWith("_1") ? { employeeId: "employee" } : null);
  t.mock.method(checkModel, "findOne", async () => null);
  let writes = 0;
  t.mock.method(checkModel, "findOneAndUpdate", async () => { writes++; });
  t.mock.method(accountModel, "updateOne", async () => { writes++; });
  t.mock.method(apify, "fetchQuoraProfileData", async () => { account.archivedAt = new Date(); return { success: true, following: 2, answers: 3, questions: 4 }; });
  delete require.cache[servicePath];
  assert.equal(await require(servicePath).verifyQuoraCTR("account", "2026-11-19"), null);
  assert.equal(writes, 0);
  delete require.cache[servicePath];
});

test("a partial observation advances baseline and retains a recent question observation", async t => {
  const account = { _id: "account", profileUrl: "https://www.quora.com/profile/Test", baselineCapturedAt: new Date(), baselineFollowing: 10, baselineAnswers: 20, baselineQuestions: 5 };
  t.mock.method(accountModel, "updateOne", async () => ({ modifiedCount: 1 }));
  t.mock.method(accountModel, "findById", async () => account);
  t.mock.method(executionModel, "findOne", async () => ({ employeeId: "employee" }));
  let lookups = 0;
  let previousQuery;
  t.mock.method(checkModel, "findOne", query => {
    if (lookups++ === 0) return Promise.resolve(null);
    previousQuery = query;
    return { sort: async () => ({ activityMeta: { questionsValidTill: new Date(Date.now() + 86400000) } }) };
  });
  let written;
  t.mock.method(checkModel, "findOneAndUpdate", async (_filter, update) => { written = update.$set; return written; });
  t.mock.method(apify, "fetchQuoraProfileData", async () => ({ success: true, following: 11, answers: 20, questions: 5, runId: "run" }));
  delete require.cache[servicePath];
  const { verifyQuoraCTR } = require(servicePath);
  await verifyQuoraCTR("account", "2026-11-19");
  assert.equal(written.status, "partial");
  assert.equal(previousQuery["profileResults.profile1.url"], account.profileUrl);
  assert.ok(written.activityMeta.questionsValidTill);
  assert.equal(account.baselineFollowing, 11);
  assert.equal(account.baselineAnswers, 20);
  assert.equal(account.baselineQuestions, 5);
  delete require.cache[servicePath];
});

test("a saved observation repairs an interrupted baseline update without rerunning the actor", async t => {
  const capturedAt = new Date("2026-11-18T10:00:00Z");
  const verifiedAt = new Date("2026-11-19T10:00:00Z");
  const account = { _id: "account", profileUrl: "https://www.quora.com/profile/Test", baselineCapturedAt: capturedAt, baselineFollowing: 10, baselineAnswers: 20, baselineQuestions: 5 };
  t.mock.method(accountModel, "findById", async () => account);
  t.mock.method(executionModel, "findOne", async () => ({ employeeId: "employee" }));
  t.mock.method(checkModel, "findOneAndUpdate", async (_filter, update) => update.$set);
  t.mock.method(checkModel, "findOne", async () => ({ status: "done", metadata: { verifiedAt }, actual: { followingBefore: 10, answersBefore: 20, questionsBefore: 5, followingAfter: 11, answersAfter: 22, questionsAfter: 6 } }));
  let update;
  t.mock.method(accountModel, "updateOne", async (filter, values) => { update = { filter, values }; });
  let actorCalls = 0;
  t.mock.method(apify, "fetchQuoraProfileData", async () => { actorCalls++; });
  delete require.cache[servicePath];
  await require(servicePath).verifyQuoraCTR("account", "2026-11-19");
  assert.equal(update.values.$set.baselineAnswers, 22);
  assert.equal(update.filter.baselineAnswers, 20);
  assert.equal(actorCalls, 0);
  delete require.cache[servicePath];
});

 test("both Quora profiles are checked independently and saved once per claim", async t => {
  const account = { _id: "account", profileUrl: "https://www.quora.com/profile/One", profileUrl2: "https://www.quora.com/profile/Two", baselineCapturedAt: new Date(), baseline2CapturedAt: new Date(), baselineFollowing: 1, baselineAnswers: 2, baselineQuestions: 3, baseline2Following: 10, baseline2Answers: 20, baseline2Questions: 30 };
  t.mock.method(accountModel, "findById", async () => account);
  t.mock.method(accountModel, "updateOne", async () => ({ modifiedCount: 1 }));
  t.mock.method(executionModel, "findOne", async () => ({ employeeId: "employee" }));
  t.mock.method(checkModel, "findOne", query => query.date && typeof query.date === "object" ? { sort: async () => null } : Promise.resolve(null));
  let written;
  t.mock.method(checkModel, "findOneAndUpdate", async (_filter, update) => { written = update.$set; return written; });
  const calls = [];
  t.mock.method(apify, "fetchQuoraProfileData", async url => { calls.push(url); return url.endsWith("One") ? { success: true, following: 2, answers: 3, questions: 4 } : { success: true, following: 10, answers: 20, questions: 30 }; });
  delete require.cache[servicePath];
  await require(servicePath).verifyQuoraCTR("account", "2026-11-19");
  assert.equal(calls.length, 2);
  assert.equal(written.profileResults.profile1.status, "done");
  assert.equal(written.profileResults.profile2.status, "not_done");
  assert.notEqual(written.status, "done");
  assert.equal(account.baselineFollowing, 2);
  assert.equal(account.baseline2Following, 10);
  delete require.cache[servicePath];
 });

 test("missing second-profile data is unavailable without erasing the first result", async t => {
  const account = { _id: "account", profileUrl: "https://www.quora.com/profile/One", profileUrl2: "https://www.quora.com/profile/Two", baselineCapturedAt: new Date(), baseline2CapturedAt: new Date(), baselineFollowing: 1, baselineAnswers: 2, baselineQuestions: 3, baseline2Following: 10, baseline2Answers: 20, baseline2Questions: 30 };
  t.mock.method(accountModel, "findById", async () => account);
  t.mock.method(accountModel, "updateOne", async () => ({ modifiedCount: 1 }));
  t.mock.method(executionModel, "findOne", async () => ({ employeeId: "employee" }));
  t.mock.method(checkModel, "findOne", query => query.date && typeof query.date === "object" ? { sort: async () => null } : Promise.resolve(null));
  let written;
  t.mock.method(checkModel, "findOneAndUpdate", async (_filter, update) => { written = update.$set; return written; });
  t.mock.method(apify, "fetchQuoraProfileData", async url => url.endsWith("One") ? { success: true, following: 2, answers: 3, questions: 4 } : { success: true, following: 11, answers: null, questions: 30 });
  delete require.cache[servicePath];
  await require(servicePath).verifyQuoraCTR("account", "2026-11-19");
  assert.equal(written.status, "unavailable");
  assert.equal(written.profileResults.profile1.status, "done");
  assert.equal(written.profileResults.profile2.status, "unavailable");
  assert.equal(account.baseline2Following, 10);
  delete require.cache[servicePath];
 });

test("verifies only the marked Quora profile", async t => {
  const account = { _id: "account", profileUrl: "https://www.quora.com/profile/One", profileUrl2: "https://www.quora.com/profile/Two", name2: "Two", baselineCapturedAt: new Date(), baseline2CapturedAt: new Date(), baselineFollowing: 1, baselineAnswers: 2, baselineQuestions: 3, baseline2Following: 10, baseline2Answers: 20, baseline2Questions: 30 };
  t.mock.method(accountModel, "findById", async () => account);
  t.mock.method(accountModel, "updateOne", async () => ({ modifiedCount: 1 }));
  t.mock.method(executionModel, "findOne", async query => query.taskId.endsWith("_2") ? { employeeId: "employee" } : null);
  t.mock.method(checkModel, "findOne", query => query.date && typeof query.date === "object" ? { sort: async () => null } : Promise.resolve(null));
  let written;
  t.mock.method(checkModel, "findOneAndUpdate", async (_filter, update) => { written = update.$set; return written; });
  const calls = [];
  t.mock.method(apify, "fetchQuoraProfileData", async url => { calls.push(url); return { success: true, following: 11, answers: 21, questions: 31 }; });
  delete require.cache[servicePath];
  await require(servicePath).verifyQuoraCTR("account", "2026-11-19");
  assert.deepEqual(calls, [account.profileUrl2]);
  assert.equal(written.profileResults.profile2.status, "done");
  assert.equal(written.status, "pending");
  assert.equal(account.baselineFollowing, 1);
  delete require.cache[servicePath];
});
