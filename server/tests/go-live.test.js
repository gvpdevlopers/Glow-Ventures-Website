const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { checkSettings, reportSettings, health, closeGracefully } = require("../utils/runtime");
const { removeAccounts, ACCOUNTS } = require("../scripts/seedTestAccounts");

const SECRET = "x".repeat(48);
const good = { NODE_ENV: "production", MONGODB_URI_CORE: "mongodb://db/core", JWT_SECRET: SECRET, CLIENT_URL: "https://glowventures.org" };

test("a complete production setup passes the start-up check", () => {
  assert.deepEqual(checkSettings(good), { errors: [], warnings: [] });
  assert.equal(reportSettings(good, { warn() {}, error() {} }), true);
});

test("a production start stops without a database, a JWT secret or a readable CLIENT_URL", () => {
  const quiet = { warn() {}, error() {} };
  for (const env of [{ ...good, MONGODB_URI_CORE: "" }, { ...good, JWT_SECRET: "" }, { ...good, CLIENT_URL: "glowventures" }]) {
    assert.equal(checkSettings(env).errors.length, 1, JSON.stringify(env));
    assert.equal(reportSettings(env, quiet), false);
  }
  // Outside production the same problems are reported but the start goes on.
  assert.equal(reportSettings({ ...good, NODE_ENV: "development", JWT_SECRET: "" }, quiet), true);
  // MONGO_URI is still accepted for older setups.
  assert.deepEqual(checkSettings({ ...good, MONGODB_URI_CORE: "", MONGO_URI: "mongodb://db/core" }).errors, []);
});

test("weak or half-finished settings are warned about by name, never by value", () => {
  const { warnings, errors } = checkSettings({
    NODE_ENV: "development", MONGODB_URI_CORE: "mongodb://db/core", JWT_SECRET: "short-secret",
    CLIENT_URL: "https://dev.glowventures.org", RAZORPAY_KEY_ID: "rzp_test_1", MONGODB_URI_CTR: "mongodb://db/ctr",
  });
  assert.deepEqual(errors, []);
  const text = warnings.join("\n");
  for (const name of ["JWT_SECRET", "NODE_ENV", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET", "CTR_ENCRYPTION_KEY"]) assert.match(text, new RegExp(name));
  assert.doesNotMatch(text, /short-secret|rzp_test_1|mongodb:\/\//);
  assert.match(checkSettings({ ...good, CLIENT_URL: "" }).warnings.join(), /CLIENT_URL/);
});

const answer = () => ({ statusCode: 200, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } });

test("the health check answers 200 only while the core database is connected", () => {
  const up = answer(); health({ readyState: 1 })({}, up);
  assert.equal(up.statusCode, 200); assert.equal(up.body.database, "connected"); assert.equal(up.body.success, true);
  for (const readyState of [0, 2, 3]) {
    const down = answer(); health({ readyState })({}, down);
    assert.equal(down.statusCode, 503); assert.equal(down.body.success, false);
  }
  assert.deepEqual(Object.keys(up.body).sort(), ["database", "message", "success", "uptimeSeconds"]);
});

test("a shutdown finishes open requests first and happens once", async () => {
  const server = new EventEmitter();
  let closed = 0;
  server.close = (done) => { closed += 1; setImmediate(done); };
  const codes = [];
  const exited = new Promise((resolve) => {
    const shutdown = closeGracefully(server, { log: { log() {}, warn() {} }, exit: (code) => { codes.push(code); resolve(); } });
    shutdown("SIGTERM"); shutdown("SIGTERM");
  });
  await exited;
  assert.equal(closed, 1);
  assert.deepEqual(codes, [0]);
  process.removeAllListeners("SIGTERM"); process.removeAllListeners("SIGINT");
});

/** In-memory stand-ins for the User and Order models. */
function fakeModels(users, orders) {
  const matches = (doc, filter) => Object.entries(filter).every(([key, value]) => String(doc[key]) === String(value));
  const User = {
    findOne: (filter) => ({ select: async () => users.find((user) => matches(user, filter)) || null }),
    deleteOne: async ({ _id }) => { users.splice(users.findIndex((user) => user._id === _id), 1); },
    updateOne: async ({ _id }, update) => {
      const user = users.find((entry) => entry._id === _id);
      Object.assign(user, update.$set); user.tokenVersion = (user.tokenVersion || 0) + update.$inc.tokenVersion;
    },
  };
  const Order = { countDocuments: async ({ $or }) => orders.filter((order) => $or.some((filter) => matches(order, filter))).length };
  return { User, Order };
}

test("removing the test sign-ins deletes unused ones, switches off linked ones and leaves real accounts alone", async () => {
  const users = [
    { _id: "a1", username: "admin", email: "admin@local.test", isActive: true, isOwner: true, password: "h" },
    { _id: "e1", username: "employee", email: "real.person@glowventures.org", isActive: true, password: "h" },
    { _id: "u1", username: "user", email: "user@local.test", isActive: true, password: "h", tokenVersion: 2 },
  ];
  const orders = [{ client: "u1" }, { client: "u1" }];

  const preview = fakeModels(users, orders);
  const planned = await removeAccounts({ ...preview, dryRun: true });
  assert.deepEqual(planned.map((line) => line.split(":")[0].trim()), ["would delete admin", "absent   employee", "would switch off user"]);
  assert.equal(users.length, 3, "a dry run changes nothing");

  const lines = await removeAccounts(fakeModels(users, orders));
  assert.equal(lines.length, ACCOUNTS.length);
  assert.deepEqual(users.map((user) => user._id), ["e1", "u1"]);
  assert.equal(users[0].isActive, true, "an account the script did not make is untouched");
  const user = users[1];
  assert.equal(user.isActive, false); assert.equal(user.tokenVersion, 3); assert.notEqual(user.password, "h");
  assert.match(lines[2], /2 orders point to it/);
});
