const test = require("node:test");
const assert = require("node:assert/strict");
const axios = require("axios");
const VerificationRun = require("../models/VerificationRun");
const { runWithLock } = require("../services/verificationRun.service");
process.env.APIFY_TOKEN ||= "test-token";
process.env.APIFY_QUORA_ACTOR_ID ||= "test-actor";
const { fetchQuoraProfileData } = require("../services/quoraApify.service");

for (const scenario of [
  { name: "403 rejection", error: Object.assign(new Error("Forbidden"), { response: { status: 403 } }), expected: ["STARTING", "FAILED"] },
  { name: "lost response", error: Object.assign(new Error("timeout"), { code: "ECONNABORTED" }), expected: ["STARTING"] },
]) {
  test(`Quora actor start: ${scenario.name} preserves the correct recovery state`, async t => {
    const states = [];
    t.mock.method(VerificationRun, "findById", () => ({ lean: async () => null }));
    t.mock.method(VerificationRun, "findOneAndUpdate", async () => ({}));
    t.mock.method(VerificationRun, "updateOne", async (_filter, update) => {
      if (update.$set.actorStatus) states.push(update.$set.actorStatus);
      return { matchedCount: 1 };
    });
    t.mock.method(axios, "post", async () => { throw scenario.error; });
    t.mock.method(console, "error", () => {});
    const run = await runWithLock("quora", () => fetchQuoraProfileData("https://www.quora.com/profile/Test"), { operation: "verification" });
    assert.equal(run.result.success, false);
    assert.deepEqual(states, scenario.expected);
  });
}
