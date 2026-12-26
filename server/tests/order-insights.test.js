const test = require('node:test');
const assert = require('node:assert/strict');
const { buildOrderInsights, serviceShares } = require('../utils/orderInsights');

const A = { _id: 'a1', name: 'Asha' };
const B = { _id: 'b1', name: 'Bilal' };
const STAFF = { _id: 's1', name: 'Sam' };
const start = new Date('2026-12-01T00:00:00Z');

test('an order amount is split across its services in proportion to each line', () => {
  const shares = serviceShares({ amount: 1180, items: [
    { amount: 750, serviceSnapshot: { name: 'Reels' } }, { amount: 250, serviceSnapshot: { name: 'Ads' } },
  ] });
  assert.deepEqual(shares.map((share) => [share.name, Math.round(share.value)]), [['Reels', 885], ['Ads', 295]]);
  assert.deepEqual(serviceShares({ amount: 500, serviceSnapshot: { name: 'SEO' } }), [{ name: 'SEO', value: 500 }]);
});

test('top services and clients leave out cancelled orders and mark returning clients', () => {
  const result = buildOrderInsights({
    start, today: '2026-12-20',
    returningIds: ['a1'],
    periodOrders: [
      { client: A, amount: 3000, orderStatus: 'completed', serviceSnapshot: { name: 'SEO' } },
      { client: A, amount: 1000, orderStatus: 'pending', serviceSnapshot: { name: 'Reels' } },
      { client: B, amount: 2000, orderStatus: 'in_progress', serviceSnapshot: { name: 'Reels' } },
      { client: B, amount: 9000, orderStatus: 'cancelled', serviceSnapshot: { name: 'Website' } },
    ],
  });
  assert.deepEqual(result.topServices.map((entry) => `${entry.name}:${entry.orders}:${entry.value}`), ['Reels:2:3000', 'SEO:1:3000']);
  assert.deepEqual(result.topClients.map((entry) => `${entry.name}:${entry.value}:${entry.returning}`), ['Asha:4000:true', 'Bilal:2000:false']);
  assert.deepEqual(result.clients, { total: 2, returning: 1 });
});

test('time to complete uses the first move to completed inside the period', () => {
  const result = buildOrderInsights({ start, today: '2026-12-20', completedOrders: [
    { createdAt: '2026-12-01T00:00:00Z', statusHistory: [{ newStatus: 'completed', changedAt: '2026-12-03T00:00:00Z' }] },
    { createdAt: '2026-12-02T00:00:00Z', statusHistory: [{ newStatus: 'completed', changedAt: '2026-12-08T00:00:00Z' }, { newStatus: 'completed', changedAt: '2026-12-15T00:00:00Z' }] },
    { createdAt: '2026-11-01T00:00:00Z', statusHistory: [{ newStatus: 'completed', changedAt: '2026-11-20T00:00:00Z' }] },
  ] });
  assert.deepEqual(result.turnaround, { completed: 2, medianDays: 4 });
});

test('money owed and open work per person, with overdue by due day', () => {
  const result = buildOrderInsights({ start, today: '2026-12-20', openOrders: [
    { orderStatus: 'in_progress', paymentStatus: 'pending', amount: 1000, assignedTo: STAFF, dueDate: '2026-12-19T12:00:00Z' },
    { orderStatus: 'pending', paymentStatus: 'paid', amount: 500, assignedTo: STAFF, dueDate: '2026-12-20T12:00:00Z' },
    { orderStatus: 'completed', paymentStatus: 'pending', amount: 700, assignedTo: STAFF },
    { orderStatus: 'cancelled', paymentStatus: 'pending', amount: 900 },
    { orderStatus: 'on_hold', paymentStatus: 'paid', amount: 100 },
  ] });
  assert.deepEqual(result.unpaid, { orders: 2, amount: 1700 });
  assert.deepEqual(result.workload, { people: [{ id: 's1', name: 'Sam', open: 2, overdue: 1 }], unassigned: 1 });
});

test('company order figures are for owners and managers', () => {
  const router = require('../routes/hubRoutes');
  const protect = require('../middleware/auth');
  const orderStaff = require('../middleware/orderStaff');
  const contentManager = require('../middleware/contentManager');
  for (const path of ['/insights/content', '/insights/content/breakdown']) {
    const layer = router.stack.find((entry) => entry.route?.path === path);
    assert.deepEqual(layer.route.stack.slice(0, 3).map((entry) => entry.handle), [protect, orderStaff, contentManager], path);
  }
});

test('the manager check lets admins and Content managers through and stops other staff', () => {
  const contentManager = require('../middleware/contentManager');
  const run = (user) => {
    let status = 200;
    let passed = false;
    contentManager({ user }, { status(code) { status = code; return this; }, json() { return this; } }, () => { passed = true; });
    return passed ? 'next' : status;
  };
  assert.equal(run({ role: 'admin' }), 'next');
  assert.equal(run({ role: 'employee', modules: [{ key: 'content', level: 'manage' }] }), 'next');
  assert.equal(run({ role: 'employee', modules: [{ key: 'content', level: 'edit' }] }), 403);
  assert.equal(run({ role: 'employee', modules: [{ key: 'content', level: 'view' }] }), 403);
});
