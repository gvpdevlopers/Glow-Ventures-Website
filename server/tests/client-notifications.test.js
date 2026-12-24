const test = require('node:test');
const assert = require('node:assert/strict');
const { clientNotificationItems } = require('../controllers/clientNotificationsController');

const ADMIN = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const CLIENT = 'cccccccccccccccccccccccc';

const order = {
  _id: '123456789012345678901234', orderNumber: 'GV-1001', client: CLIENT, createdAt: '2026-12-01T10:00:00Z',
  statusHistory: [{ previousStatus: 'pending', newStatus: 'in_progress', changedBy: ADMIN, changedAt: '2026-12-02T10:00:00Z' }],
  codPinVerifiedAt: '2026-12-03T10:00:00Z', codPinVerifiedBy: CLIENT,
  activity: [
    { type: 'delivery_link', actor: ADMIN, at: '2026-12-04T10:00:00Z', details: { action: 'added' } },
    { type: 'invoice', actor: ADMIN, at: '2026-12-05T10:00:00Z', details: { action: 'removed' } },
    { type: 'notes', actor: ADMIN, at: '2026-12-06T10:00:00Z' },
    { type: 'assigned', actor: ADMIN, at: '2026-12-07T10:00:00Z', details: { toName: 'Staff' } },
    { type: 'due_date', actor: ADMIN, at: '2026-12-08T10:00:00Z', details: { to: '2026-12-31T12:00:00Z' } },
  ],
  archiveHistory: [{ action: 'archive', actor: ADMIN, at: '2026-12-09T10:00:00Z' }],
};

test('clients hear about status and delivery changes, newest first, linked to their order', () => {
  const items = clientNotificationItems([order], CLIENT);
  assert.deepEqual(items.map((item) => item.title), ['Delivery link added', 'Status changed to In progress']);
  assert.equal(items[0].to, `/dashboard/orders/${order._id}`);
  assert.equal(items[0].detail, 'Order GV-1001');
});

test('internal changes, their own actions, removals and placing the order stay out', () => {
  const titles = clientNotificationItems([order], CLIENT).map((item) => item.title).join(' | ');
  for (const hidden of ['notes', 'Assigned', 'Due date', 'archive', 'PIN', 'Invoice removed', 'Order placed']) {
    assert.equal(titles.includes(hidden), false, hidden);
  }
});

test('only events inside the window are listed, capped at the limit', () => {
  assert.equal(clientNotificationItems([order], CLIENT, { since: new Date('2026-12-03T00:00:00Z') }).length, 1);
  assert.equal(clientNotificationItems([order], CLIENT, { limit: 1 }).length, 1);
});

test('the route is open to signed-in users and sits before /:id', () => {
  const router = require('../routes/orderRoutes');
  const protect = require('../middleware/auth');
  const paths = router.stack.filter((layer) => layer.route).map((layer) => layer.route.path);
  assert.ok(paths.indexOf('/notifications') < paths.indexOf('/:id'));
  const layer = router.stack.find((entry) => entry.route?.path === '/notifications' && entry.route.methods.get);
  assert.equal(layer.route.stack[0].handle, protect);
});
