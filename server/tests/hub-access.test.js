const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { createRequire } = require("node:module");

const {
  effectiveModules, hasModuleAccess, validateModuleAssignments, describeModules,
} = require("../utils/moduleAccess");
const { planHubAccess } = require("../utils/hubAccessMigration");
const { MODULES } = require("../modules/registry");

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
const run = (middleware, req) => {
  const res = response();
  let passed = false;
  middleware(req, res, () => { passed = true; });
  return { passed, res };
};
const userId = "123456789012345678901234";
// A key that is not an active module: a planned one if the registry has any.
const inactiveKey = MODULES.find((module) => module.status !== "active")?.key || "not-a-module";
const activeKeys = MODULES.filter((module) => module.status === "active").map((module) => module.key);

test("owners open every active module at manage; planned modules never appear", () => {
  const access = effectiveModules({ role: "admin", isOwner: true, modules: [] });
  assert.deepEqual(access.map((entry) => entry.key).sort(), [...activeKeys].sort());
  assert.ok(access.every((entry) => entry.level === "manage"));
});

test("admins always have Content at manage, plus only the modules ticked for them", () => {
  assert.deepEqual(effectiveModules({ role: "admin", modules: [] }), [{ key: "content", level: "manage" }]);
  assert.deepEqual(effectiveModules({ role: "admin", modules: [{ key: "content", level: "view" }] }), [{ key: "content", level: "manage" }]);
  // A planned module stored by mistake grants nothing until it is active.
  assert.deepEqual(effectiveModules({ role: "admin", modules: [{ key: inactiveKey, level: "manage" }] }), [{ key: "content", level: "manage" }]);
});

test("staff made before Glow Hub keep Content edit; an explicit empty list removes it", () => {
  assert.deepEqual(effectiveModules({ role: "employee" }), [{ key: "content", level: "edit" }]);
  assert.deepEqual(effectiveModules({ role: "employee", modules: undefined }), [{ key: "content", level: "edit" }]);
  assert.deepEqual(effectiveModules({ role: "employee", modules: [] }), []);
  assert.deepEqual(effectiveModules({ role: "employee", modules: [{ key: "content", level: "view" }] }), [{ key: "content", level: "view" }]);
});

test("clients have no modules: Content's client area uses service access", () => {
  assert.deepEqual(effectiveModules({ role: "client", modules: [{ key: "content", level: "manage" }] }), []);
  assert.equal(hasModuleAccess({ role: "client" }, "content", "view"), false);
});

test("levels rank view < edit < manage", () => {
  const viewer = { role: "employee", modules: [{ key: "content", level: "view" }] };
  assert.equal(hasModuleAccess(viewer, "content", "view"), true);
  assert.equal(hasModuleAccess(viewer, "content", "edit"), false);
  const editor = { role: "employee", modules: [{ key: "content", level: "edit" }] };
  assert.equal(hasModuleAccess(editor, "content", "edit"), true);
  assert.equal(hasModuleAccess(editor, "content", "manage"), false);
  assert.equal(hasModuleAccess(null, "content", "view"), false);
});

test("module lists from admin screens are validated", () => {
  assert.deepEqual(validateModuleAssignments([{ key: "content", level: "edit" }], "employee"), [{ key: "content", level: "edit" }]);
  assert.deepEqual(validateModuleAssignments([], "employee"), []);
  for (const [input, role, pattern] of [
    ["content", "employee", /must be a list/],
    [[{ key: "nope", level: "edit" }], "employee", /Unknown module/],
    [[{ key: inactiveKey, level: "edit" }], "employee", /not available yet|Unknown module/],
    [[{ key: "content", level: "owner" }], "employee", /view, edit or manage/],
    [[{ key: "content", level: "edit" }, { key: "content", level: "view" }], "employee", /listed twice/],
    [[{ key: "content", level: "edit" }], "client", /service access/],
  ]) {
    assert.throws(() => validateModuleAssignments(input, role), (error) => error.statusCode === 400 && pattern.test(error.message));
  }
});

test("hub module list gives admins the admin path and staff the staff path", () => {
  assert.equal(describeModules({ role: "admin", modules: [] })[0].path, "/admin");
  // Content's overview shows company money: staff below Manage open the order list instead.
  assert.equal(describeModules({ role: "employee" })[0].path, "/staff/orders");
  assert.equal(describeModules({ role: "employee", modules: [{ key: "content", level: "manage" }] })[0].path, "/staff");
  assert.equal(describeModules({ role: "employee" })[0].name, "Content");
});

test("requireModule: reading needs view, changing needs edit, no access is 403", () => {
  const requireModule = require("../middleware/requireModule");
  const gate = requireModule("content");
  const viewer = { role: "employee", modules: [{ key: "content", level: "view" }] };
  assert.equal(run(gate, { method: "GET", user: viewer }).passed, true);
  const blocked = run(gate, { method: "POST", user: viewer });
  assert.equal(blocked.passed, false);
  assert.equal(blocked.res.statusCode, 403);
  assert.match(blocked.res.body.message, /edit access to Content/);
  assert.equal(run(gate, { method: "GET", user: { role: "employee", modules: [] } }).passed, false);
  assert.equal(run(gate, { method: "GET" }).passed, false);
  assert.equal(run(requireModule("content", "manage"), { method: "GET", user: { role: "admin", modules: [] } }).passed, true);
  assert.throws(() => requireModule("not-a-module"), /unknown module/);
});

test("order staff gate: admins pass, staff need Content, clients never pass", () => {
  const orderStaff = require("../middleware/orderStaff");
  assert.equal(run(orderStaff, { method: "PATCH", user: { role: "admin", modules: [] } }).passed, true);
  assert.equal(run(orderStaff, { method: "PATCH", user: { role: "employee" } }).passed, true, "legacy staff keep access");
  const viewer = { role: "employee", modules: [{ key: "content", level: "view" }] };
  assert.equal(run(orderStaff, { method: "GET", user: viewer }).passed, true);
  assert.equal(run(orderStaff, { method: "PATCH", user: viewer }).res.statusCode, 403);
  assert.equal(run(orderStaff, { method: "GET", user: { role: "employee", modules: [] } }).res.statusCode, 403);
  assert.equal(run(orderStaff, { method: "GET", user: { role: "client" } }).res.statusCode, 403);
});

test("migration fills only accounts with no module list and sets the named owner", () => {
  const users = [
    { _id: 1, role: "employee", email: "a@x.com" },
    { _id: 2, role: "employee", email: "b@x.com", modules: [] },
    { _id: 3, role: "admin", email: "boss@x.com", isActive: true },
    { _id: 4, role: "client", email: "c@x.com" },
    { _id: 5, role: "admin", username: "ops", modules: [{ key: "content", level: "manage" }], isOwner: true, isActive: true },
  ];
  const changes = planHubAccess(users, "Boss@x.com");
  assert.deepEqual(changes.map((change) => [change._id, change.set]), [
    [1, { modules: [{ key: "content", level: "edit" }] }],
    [3, { modules: [{ key: "content", level: "manage" }], isOwner: true }],
  ]);
  assert.deepEqual(planHubAccess(users), planHubAccess(users, undefined));
  assert.throws(() => planHubAccess(users, "a@x.com"), /must be an active admin/);
  assert.throws(() => planHubAccess(users, "nobody@x.com"), /No account matches/);
});

const controllerMocks = ({ target, canManage = false, logs = [] }) => ({
  "../models/User": { findById: () => ({ select: async () => target }) },
  "../models/Order": {},
  "../utils/ownerRules": { canManageAdmins: async () => canManage },
  "../utils/activity": { logActivity: async (_req, entry) => { logs.push(entry); } },
});

test("only owners change an admin's modules; staff modules save and are logged", async () => {
  const admin = { _id: userId, role: "admin", modules: [], save: async () => {} };
  let controller = load("controllers/adminUserController.js", controllerMocks({ target: admin, canManage: false }));
  let res = response();
  await controller.updateUserModules({ params: { id: userId }, body: { modules: [] }, user: { role: "admin" } }, res);
  assert.equal(res.statusCode, 403);

  const logs = [];
  let saved = false;
  const staff = { _id: userId, name: "Asha", role: "employee", modules: undefined,
    save: async () => { saved = true; }, toObject() { return { _id: userId, role: "employee", modules: this.modules }; } };
  controller = load("controllers/adminUserController.js", controllerMocks({ target: staff, logs }));
  res = response();
  await controller.updateUserModules({ params: { id: userId }, body: { modules: [{ key: "content", level: "view" }] }, user: { role: "admin" } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(saved, true);
  assert.deepEqual(res.body.user.access, [{ key: "content", level: "view" }]);
  assert.equal(logs[0].action, "user.modules_changed");
  assert.deepEqual(logs[0].details.before, [{ key: "content", level: "edit" }]);

  res = response();
  await controller.updateUserModules({ params: { id: userId }, body: { modules: [{ key: inactiveKey, level: "view" }] }, user: { role: "admin" } }, res);
  assert.equal(res.statusCode, 400);
});

test("clients cannot be given modules", async () => {
  const client = { _id: userId, role: "client", save: async () => assert.fail("must not save") };
  const controller = load("controllers/adminUserController.js", controllerMocks({ target: client, canManage: true }));
  const res = response();
  await controller.updateUserModules({ params: { id: userId }, body: { modules: [] }, user: { role: "admin" } }, res);
  assert.equal(res.statusCode, 400);
});

test("creating an admin needs an owner; an invite replaces the password", async () => {
  let created;
  const mocks = {
    ...controllerMocks({ target: null, canManage: false }),
    "../models/User": { findOne: async () => null, create: async (doc) => { created = doc; return { _id: userId, ...doc }; } },
  };
  let controller = load("controllers/adminUserController.js", mocks);
  let res = response();
  await controller.createAdminUser({ body: { name: "A", email: "a@x.com", username: "a", password: "secret12", role: "admin" }, user: { role: "admin" } }, res);
  assert.equal(res.statusCode, 403);

  controller = load("controllers/adminUserController.js", mocks);
  res = response();
  await controller.createAdminUser({ body: { name: "S", email: "s@x.com", username: "s", role: "employee", invite: true,
    modules: [{ key: "content", level: "edit" }] }, user: { role: "admin" } }, res);
  assert.equal(res.statusCode, 201);
  assert.match(res.body.inviteLink, /\/accept-invite\?token=[A-Za-z0-9_-]{40,}$/);
  assert.match(created.inviteTokenHash, /^[a-f0-9]{64}$/);
  assert.ok(!res.body.inviteLink.includes(created.inviteTokenHash), "only the hash is stored");
  assert.deepEqual(created.modules, [{ key: "content", level: "edit" }]);
});

test("invite acceptance checks the password and uses the link once", async () => {
  const { createInvite } = require("../utils/invites");
  const invite = createInvite();
  let updateFilter;
  const invited = { _id: userId, name: "Asha", isActive: true, role: "employee", inviteTokenHash: invite.hash, inviteExpiresAt: invite.expiresAt };
  const controller = load("controllers/authController.js", {
    "../models/User": {
      findOne: (filter) => ({ select: async () => (filter.inviteTokenHash === invite.hash ? invited : null) }),
      updateOne: async (filter) => { updateFilter = filter; return { modifiedCount: 1 }; },
    },
    "../utils/activity": { logActivity: async () => {} },
  });

  let res = response();
  await controller.acceptInvite({ body: { token: invite.token, password: "short" } }, res);
  assert.equal(res.statusCode, 400);

  res = response();
  await controller.acceptInvite({ body: { token: "x".repeat(43), password: "long enough pass" } }, res);
  assert.equal(res.statusCode, 404);

  res = response();
  await controller.acceptInvite({ body: { token: invite.token, password: "long enough pass" } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(updateFilter.inviteTokenHash, invite.hash, "the update matches the hash so a link works once");

  const expired = load("controllers/authController.js", {
    "../models/User": { findOne: () => ({ select: async () => ({ ...invited, inviteExpiresAt: new Date(Date.now() - 1000) }) }) },
    "../utils/activity": { logActivity: async () => {} },
  });
  res = response();
  await expired.checkInvite({ params: { token: invite.token } }, res);
  assert.equal(res.statusCode, 404);
});

test("the session keeps a missing module list missing, so older staff keep access", async () => {
  const protect = load("middleware/auth.js", {
    jsonwebtoken: { verify: () => ({ userId, tokenVersion: 0 }) },
    "../models/User": { findById: () => ({ select: async () => ({ _id: userId, name: "Asha", role: "employee", isActive: true, tokenVersion: 0 }) }) },
  });
  const req = { headers: { authorization: "Bearer synthetic" }, method: "GET" };
  await protect(req, response(), () => {});
  assert.equal(req.user.modules, undefined);
  assert.equal(req.user.name, "Asha");
  assert.equal(hasModuleAccess(req.user, "content", "edit"), true);
});

test("module status says which modules are set up, and names missing settings only to admins", () => {
  let own = new Set(["ranking"]);
  let key = false;
  const { getModuleStatus } = load("controllers/hubController.js", {
    "../db/connections": { ownsDatabase: (k) => own.has(k), getDatabaseUsage: async () => null },
    "../modules/ctr/utils/secretFields": { hasEncryptionKey: () => key },
  });
  const owner = { role: "admin", isOwner: true, modules: [] };
  const call = (user, k) => { const res = response(); getModuleStatus({ user, params: { key: k } }, res); return res; };

  assert.deepEqual(call(owner, "ranking").body, { success: true, key: "ranking", ready: true, missing: [] });
  assert.deepEqual(call(owner, "tasks").body.missing, ["MONGODB_URI_TASKS"]);
  assert.deepEqual(call(owner, "ctr").body.missing, ["MONGODB_URI_CTR", "CTR_ENCRYPTION_KEY"]);
  own = new Set(["ctr"]); key = true;
  assert.equal(call(owner, "ctr").body.ready, true);
  // Cash Book and Content may share the core database.
  assert.equal(call(owner, "cashbook").body.ready, true);

  const staff = { role: "employee", modules: [{ key: "tasks", level: "view" }] };
  assert.deepEqual(call(staff, "tasks").body, { success: true, key: "tasks", ready: false, missing: [] });
  assert.equal(call(staff, "hr").statusCode, 404);
  assert.equal(call(owner, "nope").statusCode, 404);
});
