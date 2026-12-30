const test = require("node:test");
const assert = require("node:assert/strict");
const User = require("../models/User");
const orderForClient = require("../middleware/orderForClient");

const CLIENT = "64b000000000000000000001";
const run = async (req) => {
  const res = { code: 200, body: null, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
  let nexted = false;
  req.get = (name) => req.headers?.[name.toLowerCase()];
  await orderForClient(req, res, () => { nexted = true; });
  return { res, nexted };
};
const lookup = (t, user) => t.mock.method(User, "findById", () => ({ select: () => ({ lean: async () => user }) }));

test("without the header nothing changes", async () => {
  const req = { user: { _id: "a1", role: "client" }, headers: {} };
  const { nexted } = await run(req);
  assert.equal(nexted, true);
});

test("only an admin can order for a client", async () => {
  for (const role of ["client", "employee"]) {
    const { res, nexted } = await run({ user: { _id: "a1", role }, headers: { "x-order-for": CLIENT } });
    assert.equal(nexted, false);
    assert.equal(res.code, 403);
  }
});

test("the target must be an active client", async (t) => {
  for (const user of [null, { _id: CLIENT, role: "admin", isActive: true }, { _id: CLIENT, role: "client", isActive: false }]) {
    lookup(t, user);
    const { res, nexted } = await run({ user: { _id: "a1", role: "admin", name: "Ann" }, headers: { "x-order-for": CLIENT } });
    assert.equal(nexted, false);
    assert.equal(res.code, 404);
    t.mock.restoreAll();
  }
  const bad = await run({ user: { _id: "a1", role: "admin" }, headers: { "x-order-for": "nope" } });
  assert.equal(bad.res.code, 400);
});

test("an admin's request runs as the client and keeps who placed it", async (t) => {
  lookup(t, { _id: CLIENT, name: "Client Co", role: "client", isActive: true, allowMonthEndPayment: true, serviceAccess: { mode: "all" } });
  const req = { user: { _id: "a1", role: "admin", name: "Ann", isOwner: true }, headers: { "x-order-for": CLIENT } };
  const { nexted } = await run(req);
  assert.equal(nexted, true);
  assert.equal(req.user.role, "client");
  assert.equal(String(req.user._id), CLIENT);
  assert.equal(req.user.allowMonthEndPayment, true);
  assert.equal(req.user.isOwner, false);
  assert.deepEqual(req.orderPlacedBy, { _id: "a1", name: "Ann" });
});
