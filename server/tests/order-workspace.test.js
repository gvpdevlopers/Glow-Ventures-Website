const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const { buildOrderTimeline } = require('../utils/orderTimeline');

const ORDER = '123456789012345678901234';
const ADMIN = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const STAFF = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const CLIENT = 'cccccccccccccccccccccccc';

test('timeline merges every history newest first and names what changed', () => {
  const events = buildOrderTimeline({
    createdAt: '2026-12-01T10:00:00Z', client: CLIENT,
    statusHistory: [{ previousStatus: 'pending', newStatus: 'in_progress', changedBy: STAFF, changedAt: '2026-12-02T10:00:00Z' }],
    monthEndPaymentHistory: [{ from: 'pending', to: 'paid', changedBy: ADMIN, changedAt: '2026-12-05T10:00:00Z' }],
    activity: [
      { type: 'delivery_link', actor: STAFF, at: '2026-12-03T10:00:00Z', details: { action: 'added' } },
      { type: 'notes', actor: ADMIN, at: '2026-12-04T10:00:00Z' },
      { type: 'due_date', actor: ADMIN, at: '2026-12-06T10:00:00Z', details: { to: '2026-12-31T12:00:00Z' } },
    ],
  });
  assert.deepEqual(events.map((event) => event.title), [
    'Due date set to 31 Dec 2026', 'Payment marked Paid', 'Admin notes edited', 'Delivery link added', 'Status changed to In progress', 'Order placed',
  ]);
  assert.equal(events.at(-1).actor, CLIENT);
});

test('staff timelines leave out admin note edits', () => {
  const order = { createdAt: '2026-12-01T10:00:00Z', activity: [{ type: 'notes', actor: ADMIN, at: '2026-12-04T10:00:00Z' }] };
  assert.equal(buildOrderTimeline(order, { includeInternal: false }).some((event) => event.kind === 'notes'), false);
  assert.equal(buildOrderTimeline(order).some((event) => event.kind === 'notes'), true);
});

test('activity is hidden by default and never sent to clients', () => {
  const Order = require('../models/Order');
  assert.equal(Order.schema.path('activity').options.select, false);
  const source = fs.readFileSync(path.resolve(__dirname, '../controllers/orderController.js'), 'utf8');
  const serializer = source.slice(source.indexOf('const toClientVisibleOrder'), source.indexOf('const toClientVisibleOrder') + 600);
  for (const field of ['assignedTo', 'dueDate', 'activity']) assert.match(serializer, new RegExp(`"${field}"`));
});

function workspace({ order = { _id: ORDER, assignedTo: null, dueDate: null }, staff = [], matched = 1 } = {}) {
  const writes = [];
  const activity = [];
  const chain = (value) => ({ select: () => chain(value), populate: () => chain(value), sort: () => chain(value), lean: async () => value });
  const Order = {
    findById: () => chain(order),
    updateOne: async (filter, update) => { writes.push({ filter, update }); return { matchedCount: matched }; },
  };
  const User = { find: () => chain(staff) };
  const filename = path.resolve(__dirname, '../controllers/orderWorkspaceController.js');
  const module = { exports: {} };
  const realRequire = createRequire(filename);
  const stubs = {
    '../models/Order': Order,
    '../models/User': User,
    '../utils/orderActivity': { recordOrderActivity: async (...args) => { activity.push(args); } },
  };
  vm.runInThisContext(`(function(require,module,exports){${fs.readFileSync(filename, 'utf8')}\n})`, { filename })(
    (name) => stubs[name] || realRequire(name), module, module.exports);
  const call = async (body, user = { _id: ADMIN, role: 'admin' }) => {
    const res = { statusCode: 200, status(code) { this.statusCode = code; return this; }, json(payload) { this.body = payload; return this; } };
    await module.exports.updateOrderAssignment({ user, params: { id: ORDER }, body }, res);
    return res;
  };
  return { call, writes, activity, controller: module.exports };
}

const member = { _id: STAFF, name: 'Riya', username: 'riya', role: 'employee', modules: [{ key: 'content', level: 'edit' }] };

test('only admins assign, and only to active staff with Content access', async () => {
  const noContent = { ...member, modules: [{ key: 'relay', level: 'edit' }] };
  for (const role of ['employee', 'client', undefined]) assert.equal((await workspace().call({ assignedTo: STAFF }, { role })).statusCode, 403);
  assert.equal((await workspace({ staff: [noContent] }).call({ assignedTo: STAFF })).statusCode, 400);
  assert.equal((await workspace({ staff: [member] }).call({ assignedTo: 'not-an-id' })).statusCode, 400);
  assert.equal((await workspace().call({})).statusCode, 400);
});

test('assignment writes only what changed, guards against lost updates and records it', async () => {
  const f = workspace({ staff: [member] });
  const res = await f.call({ assignedTo: STAFF, dueDate: '2026-12-31' });
  assert.equal(res.statusCode, 200);
  assert.equal(f.writes.length, 1);
  assert.deepEqual(f.writes[0].filter, { _id: ORDER, assignedTo: null, dueDate: null });
  assert.equal(String(f.writes[0].update.$set.assignedTo), STAFF);
  assert.equal(f.writes[0].update.$set.dueDate.toISOString(), '2026-12-31T12:00:00.000Z');
  assert.deepEqual(f.activity.map((entry) => entry[2]), ['assigned', 'due_date']);
  assert.equal(f.activity[0][3].toName, 'Riya');

  const same = workspace({ order: { _id: ORDER, assignedTo: STAFF, dueDate: new Date('2026-12-31T12:00:00Z') }, staff: [member] });
  await same.call({ assignedTo: STAFF, dueDate: '2026-12-31' });
  assert.equal(same.writes.length, 0);
  assert.equal(same.activity.length, 0);

  assert.equal((await workspace({ staff: [member], matched: 0 }).call({ assignedTo: STAFF })).statusCode, 409);
});

test('due dates must be real calendar days; empty clears them', async () => {
  const { parseDueDate } = workspace().controller;
  assert.equal(parseDueDate('2026-02-30'), undefined);
  assert.equal(parseDueDate('31/12/2026'), undefined);
  assert.equal((await workspace().call({ dueDate: '2026-02-30' })).statusCode, 400);
  const clear = workspace({ order: { _id: ORDER, assignedTo: null, dueDate: new Date('2026-12-31T12:00:00Z') } });
  await clear.call({ dueDate: '' });
  assert.equal(clear.writes[0].update.$set.dueDate, null);
});

test('workspace routes are authenticated, with assignment for admins only', () => {
  const router = require('../routes/orderRoutes');
  const protect = require('../middleware/auth');
  const admin = require('../middleware/admin');
  const orderStaff = require('../middleware/orderStaff');
  const find = (routePath, method) => router.stack.find((layer) => layer.route?.path === routePath && layer.route.methods[method]).route.stack.map((entry) => entry.handle);
  assert.deepEqual(find('/admin/:id/assignment', 'patch').slice(0, 2), [protect, admin]);
  assert.deepEqual(find('/admin/assignable-staff', 'get').slice(0, 2), [protect, admin]);
  assert.deepEqual(find('/admin/:id/activity', 'get').slice(0, 2), [protect, admin]);
  assert.deepEqual(find('/staff/:id/activity', 'get').slice(0, 2), [protect, orderStaff]);
  // The static path must come before /admin/:id, or "assignable-staff" would be read as an order ID.
  const order = router.stack.filter((layer) => layer.route).map((layer) => layer.route.path);
  assert.ok(order.indexOf('/admin/assignable-staff') < order.indexOf('/admin/:id'));
});
