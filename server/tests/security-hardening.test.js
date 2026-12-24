const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { createRequire } = require("node:module");
const express = require("express");
const jwt = require("jsonwebtoken");
const { securityHeaders, rejectUnsafeKeys, findUnsafeKey, apiNotFound, errorHandler } = require("../middleware/security");

function load(file, mocks = {}) {
  const filename = path.resolve(__dirname, "..", file);
  const module = { exports: {} };
  const realRequire = createRequire(filename);
  const requireMock = (id) => Object.hasOwn(mocks, id) ? mocks[id] : realRequire(id);
  vm.runInThisContext(`(function(require,module,exports){${fs.readFileSync(filename, "utf8")}\n})`,
    { filename })(requireMock, module, module.exports);
  return module.exports;
}
const response = () => ({
  statusCode: 200, headers: {},
  status(code) { this.statusCode = code; return this; },
  set(key, value) { this.headers[key] = value; return this; },
  json(body) { this.body = body; return this; },
});

async function withApp(build, run) {
  const app = express();
  build(app);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await run(base); } finally { await new Promise((resolve) => server.close(resolve)); }
}

const hardenedApp = (app) => {
  app.use(securityHeaders);
  app.use(express.json({ limit: "1kb" }));
  app.use(rejectUnsafeKeys);
  app.post("/api/echo", (req, res) => res.json({ ok: true, body: req.body }));
  app.get("/api/boom", () => { throw new Error("secret internal detail"); });
  app.use("/api", apiNotFound);
  app.use(errorHandler);
};

test("findUnsafeKey spots Mongo operators and prototype keys at any depth", () => {
  assert.equal(findUnsafeKey({ identifier: { $ne: "" } }), "$ne");
  assert.equal(findUnsafeKey({ a: [{ b: { $where: "1" } }] }), "$where");
  assert.equal(findUnsafeKey(JSON.parse('{"__proto__":{"isAdmin":true}}')), "__proto__");
  assert.equal(findUnsafeKey({ constructor: { prototype: {} } }), "constructor");
  assert.equal(findUnsafeKey({ name: "Asha", price: "$100", tags: ["$5"] }), null);
  let deep = {}; const root = deep;
  for (let i = 0; i < 40; i += 1) { deep.next = {}; deep = deep.next; }
  assert.ok(findUnsafeKey(root));
});

test("bodies with operator or prototype keys are refused before any handler runs", async () => {
  await withApp(hardenedApp, async (base) => {
    for (const body of ['{"identifier":{"$gt":""}}', '{"__proto__":{"role":"admin"}}', '{"filter":{"$where":"sleep(1)"}}']) {
      const res = await fetch(`${base}/api/echo`, { method: "POST", headers: { "Content-Type": "application/json" }, body });
      assert.equal(res.status, 400, body);
    }
    const ok = await fetch(`${base}/api/echo`, { method: "POST", headers: { "Content-Type": "application/json" }, body: '{"note":"costs $10"}' });
    assert.equal(ok.status, 200);
    const query = await fetch(`${base}/api/echo?$where=1`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    assert.equal(query.status, 400);
  });
});

test("API errors are JSON without internals, with security headers", async () => {
  await withApp(hardenedApp, async (base) => {
    const boom = await fetch(`${base}/api/boom`);
    assert.equal(boom.status, 500);
    const text = await boom.text();
    assert.doesNotMatch(text, /secret internal detail|at .*\.js/);
    assert.equal(boom.headers.get("x-content-type-options"), "nosniff");
    assert.equal(boom.headers.get("x-frame-options"), "DENY");
    assert.equal(boom.headers.get("cache-control"), "no-store");

    const bad = await fetch(`${base}/api/echo`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{oops" });
    assert.equal(bad.status, 400);
    assert.deepEqual(await bad.json(), { success: false, message: "Invalid JSON." });

    const big = await fetch(`${base}/api/echo`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ x: "a".repeat(5000) }) });
    assert.equal(big.status, 413);

    const missing = await fetch(`${base}/api/nothing-here`);
    assert.equal(missing.status, 404);
    assert.equal((await missing.json()).success, false);
  });
});

test("sessions signed with another algorithm or no signature are refused", async () => {
  const secret = "test-secret-for-algorithm-pinning-0123456789";
  const previous = process.env.JWT_SECRET;
  process.env.JWT_SECRET = secret;
  try {
    const userId = "123456789012345678901235";
    const protect = load("middleware/auth.js", {
      "../models/User": { findById: () => ({ select: async () => ({ _id: userId, role: "admin", isOwner: true, isActive: true }) }) },
    });
    const attempt = async (token) => {
      const res = response(); let passed = false;
      await protect({ headers: { authorization: `Bearer ${token}` }, method: "GET", get: () => undefined }, res, () => { passed = true; });
      return passed ? 200 : res.statusCode;
    };
    assert.equal(await attempt(jwt.sign({ userId }, secret)), 200);
    assert.equal(await attempt(jwt.sign({ userId }, secret, { algorithm: "HS512" })), 401);
    const unsigned = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString("base64url")}.${Buffer.from(JSON.stringify({ userId })).toString("base64url")}.`;
    assert.equal(await attempt(unsigned), 401);
  } finally {
    if (previous === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = previous;
  }
});

test("contact form: the hidden field silently drops bots, real enquiries are stored", async () => {
  const created = [];
  const { createContactSubmission } = load("controllers/contactSubmissionController.js", {
    "../models/ContactSubmission": { create: async (doc) => { created.push(doc); return doc; } },
  });
  const enquiry = { name: "Asha Rao", email: "asha@example.com", phone: "+91 98765 43210", service: "SEO", message: "We need help with search rankings." };

  const botRes = response();
  await createContactSubmission({ body: { ...enquiry, website: "http://spam.example" } }, botRes);
  assert.equal(botRes.statusCode, 201);
  assert.equal(created.length, 0);

  const realRes = response();
  await createContactSubmission({ body: { ...enquiry, website: "" } }, realRes);
  assert.equal(realRes.statusCode, 201);
  assert.equal(created.length, 1);
  assert.equal(created[0].website, undefined);
});

test("contact form: project details are optional, but must be text when sent", async () => {
  const created = [];
  const { createContactSubmission } = load("controllers/contactSubmissionController.js", {
    "../models/ContactSubmission": { create: async (doc) => { created.push(doc); return doc; } },
  });
  const enquiry = { name: "Asha Rao", email: "asha@example.com", phone: "+91 98765 43210", service: "SEO" };
  const send = async (body) => { const res = response(); await createContactSubmission({ body }, res); return res.statusCode; };

  // Left out, blank, or short: all accepted, with no minimum length.
  for (const body of [enquiry, { ...enquiry, message: "" }, { ...enquiry, message: "   " }, { ...enquiry, message: "SEO help" }]) {
    assert.equal(await send(body), 201);
  }
  assert.deepEqual(created.map((doc) => doc.message), ["", "", "", "SEO help"]);

  assert.equal(await send({ ...enquiry, message: { $gt: "" } }), 400);
  assert.equal(await send({ ...enquiry, message: "x".repeat(5001) }), 400);
  assert.equal(await send({ ...enquiry, name: "" }), 400);
  assert.equal(created.length, 4);
});

test("contact form is limited to 8 enquiries an hour per address", async () => {
  const counts = new Map();
  const contactLimit = load("middleware/contactLimit.js", {
    "../models/RateBucket": { findOneAndUpdate: async ({ _id }) => { counts.set(_id, (counts.get(_id) || 0) + 1); return { count: counts.get(_id) }; } },
  });
  let allowed = 0; let last;
  for (let i = 0; i < 10; i += 1) {
    last = response();
    await contactLimit({ ip: "203.0.113.9" }, last, () => { allowed += 1; });
  }
  assert.equal(allowed, 8);
  assert.equal(last.statusCode, 429);
  assert.ok(Number(last.headers["Retry-After"]) > 0);
  const other = response(); let otherAllowed = false;
  await contactLimit({ ip: "198.51.100.4" }, other, () => { otherAllowed = true; });
  assert.ok(otherAllowed);
});

test("admin-set passwords follow the invite rule: 8 to 72 bytes", async () => {
  const { resetAdminUserPassword } = load("controllers/adminUserController.js", {
    "../models/User": { findById: async () => null },
  });
  for (const password of ["short7!", "é".repeat(37), 12345678]) {
    const res = response();
    await resetAdminUserPassword({ params: { id: "123456789012345678901235" }, body: { password }, user: { role: "admin", isOwner: true } }, res);
    assert.equal(res.statusCode, 400, String(password).slice(0, 10));
  }
  const ok = response();
  await resetAdminUserPassword({ params: { id: "123456789012345678901235" }, body: { password: "long-enough-1" }, user: { role: "admin", isOwner: true } }, ok);
  assert.notEqual(ok.statusCode, 400);
});

test("localhost origins are accepted only for a dev-started API, never in production", () => {
  const saved = { CLIENT_URL: process.env.CLIENT_URL, FLAG: process.env.GLOW_DEV_LOCAL_ORIGINS, NODE_ENV: process.env.NODE_ENV };
  const restore = (key, value) => { if (value === undefined) delete process.env[key]; else process.env[key] = value; };
  try {
    process.env.CLIENT_URL = "https://dev.glowventures.org";
    const { isAllowedOrigin } = load("utils/authSession.js");
    delete process.env.GLOW_DEV_LOCAL_ORIGINS; delete process.env.NODE_ENV;
    assert.equal(isAllowedOrigin("https://dev.glowventures.org"), true);
    assert.equal(isAllowedOrigin("http://localhost:4317"), false);
    process.env.GLOW_DEV_LOCAL_ORIGINS = "1";
    assert.equal(isAllowedOrigin("http://localhost:4317"), true);
    assert.equal(isAllowedOrigin("http://127.0.0.1:5173"), true);
    assert.equal(isAllowedOrigin("http://localhost.evil.example:80"), false);
    assert.equal(isAllowedOrigin("https://evil.example"), false);
    process.env.NODE_ENV = "production";
    assert.equal(isAllowedOrigin("http://localhost:4317"), false);
  } finally {
    restore("CLIENT_URL", saved.CLIENT_URL); restore("GLOW_DEV_LOCAL_ORIGINS", saved.FLAG); restore("NODE_ENV", saved.NODE_ENV);
  }
});

test("the easy test sign-ins go only to a database on this computer unless --allow-hosted is given", () => {
  const { assertLocal } = require("../scripts/seedTestAccounts");
  const saved = process.env.NODE_ENV; delete process.env.NODE_ENV;
  try {
    for (const uri of ["mongodb://localhost:27017/glow", "mongodb://127.0.0.1:27029/hub_smoke", "mongodb://user:pw@localhost/glow?authSource=admin"]) {
      assert.doesNotThrow(() => assertLocal(uri), uri);
    }
    for (const uri of ["mongodb+srv://x:y@cluster0.example.mongodb.net/glow", "mongodb://10.0.0.5:27017/glow", "mongodb://db.glowventures.org/glow",
      "mongodb://localhost:27017,db.example.com:27017/glow", "mongodb://localhost.evil.example/glow", "", undefined]) {
      assert.throws(() => assertLocal(uri), String(uri));
    }
    process.env.NODE_ENV = "production";
    assert.throws(() => assertLocal("mongodb://localhost:27017/glow"), /production/);
  } finally {
    if (saved === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = saved;
  }
});

test("the seed log names the database host without its user name or password", () => {
  const { describeHosts } = require("../scripts/seedTestAccounts");
  assert.equal(describeHosts("mongodb+srv://glow:s3cret@cluster0.example.mongodb.net/core?retryWrites=true"), "cluster0.example.mongodb.net");
  assert.equal(describeHosts("mongodb://127.0.0.1:27017/core"), "127.0.0.1:27017");
  assert.doesNotMatch(describeHosts("mongodb://a:b@h1:1,h2:2/db"), /a:b|@/);
});
