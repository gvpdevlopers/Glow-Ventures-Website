const test = require("node:test");
const assert = require("node:assert/strict");
const TaskExecution = require("../models/TaskExecution");
const controller = require("../controllers/taskExecutionController");
test("legacy admin reset cannot bypass shared-claim verification safeguards", async t => {
  let deleted = false;
  t.mock.method(TaskExecution, "findById", async () => ({ platform: "quora", deleteOne: async () => { deleted = true; } }));
  const res = { code: 200, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
  await controller.adminResetExecution({ params: { id: "claim" } }, res);
  assert.equal(res.code, 409); assert.equal(deleted, false);
});
