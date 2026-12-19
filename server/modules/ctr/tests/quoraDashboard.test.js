const test = require("node:test");
const assert = require("node:assert/strict");
const Check = require("../models/QuoraCTRCheck");
const Claim = require("../models/TaskExecution");
const Account = require("../models/QuoraAccount");
const router = require("../routes/admin.quora.dashboard");
const handler = router.stack.find(layer => layer.route?.path === "/").route.stack.at(-1).handle;
const query = result => ({ populate() { return this; }, sort() { return this; }, select() { return this; }, async lean() { return result; } });
const response = () => ({ statusCode: 200, status(n) { this.statusCode = n; return this; }, json(data) { this.body = data; return this; } });
test("historical legacy observations show partial evidence and hide failed values", async t => {
  const observed = new Date("2026-11-19T10:00:00Z");
  const checks = [
    { _id: "check1", quoraAccountId: { _id: "a", userId: "1" }, status: "not_done", metadata: { verifiedAt: observed }, activityMeta: { followingValidTill: null, answersValidTill: new Date("2026-11-20T10:00:00Z"), questionsValidTill: null }, actual: { followingDelta: 0, newAnswersCount: 1, questionsDelta: 0 } },
    { _id: "check2", quoraAccountId: { _id: "b", userId: "2" }, status: "unavailable", actual: { followingDelta: 0, newAnswersCount: 0, questionsDelta: 0 }, metadata: { error: "Unavailable" } },
  ];
  t.mock.method(Check, "find", () => query(checks));
  t.mock.method(Claim, "find", () => query([]));
  t.mock.method(Account, "find", () => query([]));
  const res = response(); await handler({ query: { date: "2026-11-19" } }, res);
  assert.equal(res.statusCode, 200); assert.equal(res.body.rows[0].status, "partial"); assert.equal(res.body.rows[0].met, 1); assert.equal(res.body.rows[1].following, null); assert.equal(res.body.rows[1].answers, null); assert.equal(res.body.summary.partial, 1);
});
test("dashboard rejects invalid dates", async () => {
  const res = response(); await handler({ query: { date: "2026-02-30" } }, res); assert.equal(res.statusCode, 400);
});
