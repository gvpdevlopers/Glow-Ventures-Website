const test = require("node:test");
const assert = require("node:assert/strict");
const InstagramAccount = require("../models/InstagramAccount");
const TaskExecution = require("../models/TaskExecution");
const { markSharedClaim } = require("../services/dailyClaim.service");
const accountId = "507f1f77bcf86cd799439011";

test("simultaneous employees converge on one account/day claim", async (t) => {
  const stored = new Map();
  t.mock.method(InstagramAccount, "exists", async () => true);
  t.mock.method(TaskExecution, "findOne", () => ({ sort: async () => null }));
  t.mock.method(TaskExecution, "findOneAndUpdate", async (query, update) => {
    const key = String(query._id);
    if (!stored.has(key)) stored.set(key, { ...update.$setOnInsert, _id: query._id });
    return stored.get(key);
  });
  const [first, second] = await Promise.all([
    markSharedClaim({ accountId, platform: "instagram", employeeId: "employee-a" }),
    markSharedClaim({ accountId, platform: "instagram", employeeId: "employee-b" }),
  ]);
  assert.equal(stored.size, 1);
  assert.equal(String(first._id), String(second._id));
  assert.equal(first.employeeId, second.employeeId);
});

test("existing claim retains its original employee", async (t) => {
  t.mock.method(InstagramAccount, "exists", async () => true);
  const existing = { employeeId: "first-employee" };
  t.mock.method(TaskExecution, "findOne", () => ({ sort: async () => existing }));
  const result = await markSharedClaim({ accountId, platform: "instagram", employeeId: "second-employee" });
  assert.equal(result.employeeId, "first-employee");
});

test("invalid input is rejected", async () => {
  await assert.rejects(markSharedClaim({ accountId: "invalid", platform: "instagram", employeeId: "employee" }), { status: 400 });
});

test("archived or deleted Quora accounts cannot receive claims", async t => {
  const QuoraAccount = require("../models/QuoraAccount");
  t.mock.method(QuoraAccount, "exists", async () => true);
  let account = { name1: "One", archivedAt: new Date() };
  t.mock.method(QuoraAccount, "findById", () => ({ lean: async () => account }));
  await assert.rejects(markSharedClaim({ accountId, platform: "quora", employeeId: "employee", profile: 1 }), { status: 409 });
  account = { name1: "One", deletedAt: new Date() };
  await assert.rejects(markSharedClaim({ accountId, platform: "quora", employeeId: "employee", profile: 1 }), { status: 409 });
});

test("Quora profile claims are separate and converge per profile", async t => {
  const QuoraAccount = require("../models/QuoraAccount");
  t.mock.method(QuoraAccount, "exists", async () => true);
  t.mock.method(QuoraAccount, "findById", () => ({ lean: async () => ({ name1: "One", name2: "Two", status: "working" }) }));
  t.mock.method(TaskExecution, "findOne", () => ({ sort: async () => null }));
  const saved = new Map();
  t.mock.method(TaskExecution, "findOneAndUpdate", async (query, update) => { const key = String(query._id); if (!saved.has(key)) saved.set(key, update.$setOnInsert); return saved.get(key); });
  const first = await markSharedClaim({ accountId, platform: "quora", employeeId: "employee", profile: 1 });
  const second = await markSharedClaim({ accountId, platform: "quora", employeeId: "employee", profile: 2 });
  await markSharedClaim({ accountId, platform: "quora", employeeId: "other", profile: 1 });
  assert.equal(saved.size, 2);
  assert.notEqual(first.taskId, second.taskId);
  assert.equal(first.employeeId, "employee");
});

test("a blocked Quora profile does not prevent claiming the other profile", async t => {
  const QuoraAccount = require("../models/QuoraAccount");
  t.mock.method(QuoraAccount, "exists", async () => true);
  t.mock.method(QuoraAccount, "findById", () => ({ lean: async () => ({ name1: "One", name2: "Two", status: "working", profileStatus1: "not_working", profileStatus2: "working" }) }));
  t.mock.method(TaskExecution, "findOne", () => ({ sort: async () => null }));
  t.mock.method(TaskExecution, "findOneAndUpdate", async (_q, update) => update.$setOnInsert);
  await assert.rejects(markSharedClaim({ accountId, platform: "quora", employeeId: "employee", profile: 1 }), { status: 409 });
  assert.equal((await markSharedClaim({ accountId, platform: "quora", employeeId: "employee", profile: 2 })).taskId, "daily_ctr_quora_profile_2");
});

test("legacy Quora row claim is returned for either profile", async t => {
  const QuoraAccount = require("../models/QuoraAccount");
  t.mock.method(QuoraAccount, "exists", async () => true);
  t.mock.method(QuoraAccount, "findById", () => ({ lean: async () => ({ name1: "One", name2: "Two", status: "working" }) }));
  const legacy = { taskId: "daily_ctr", employeeId: "first" };
  t.mock.method(TaskExecution, "findOne", query => ({ sort: async () => query.taskId === "daily_ctr" ? legacy : null }));
  assert.equal((await markSharedClaim({ accountId, platform: "quora", employeeId: "other", profile: 1 })).employeeId, "first");
  assert.equal((await markSharedClaim({ accountId, platform: "quora", employeeId: "other", profile: 2 })).employeeId, "first");
});
