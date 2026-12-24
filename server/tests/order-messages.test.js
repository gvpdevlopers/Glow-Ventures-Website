const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { validateMessage, toView, TEAM_NAME } = require('../controllers/orderMessagesController');
const { messageNotificationItems } = require('../controllers/clientNotificationsController');
const { buildOrderTimeline } = require('../utils/orderTimeline');

const CLIENT = 'cccccccccccccccccccccccc';
const STAFF = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const ORDER = '123456789012345678901234';

test('a message needs text or a link, and links must be safe web addresses', () => {
  assert.equal(validateMessage({ body: 'Hello' }), null);
  assert.equal(validateMessage({ links: [{ url: 'https://drive.google.com/file/d/abc', label: 'Logo files' }] }), null);
  assert.match(validateMessage({ body: '   ' }), /Write a message/);
  assert.match(validateMessage({}), /Write a message/);
  assert.match(validateMessage({ body: 'x'.repeat(4001) }), /4,000/);
  assert.match(validateMessage({ body: 'Hi', links: [{ url: 'javascript:alert(1)' }] }), /https/);
  assert.match(validateMessage({ body: 'Hi', links: [{ url: 'https://user:pass@example.com' }] }), /https/);
  assert.match(validateMessage({ links: Array.from({ length: 6 }, (_, i) => ({ url: `https://example.com/${i}` })) }), /up to 5/);
  assert.match(validateMessage({ links: [{ url: 'https://example.com/a' }, { url: 'https://example.com/a' }] }), /duplicate/);
  assert.match(validateMessage({ body: 'Hi', author: STAFF }), /Write a message/, 'unknown fields are refused');
});

test('clients see the team as one name; the team sees who wrote', () => {
  const message = { _id: 'm1', body: 'Draft is ready', links: [], fromTeam: true, author: { _id: STAFF, name: 'Asha' }, createdAt: new Date() };
  assert.equal(toView(message, { _id: CLIENT, role: 'client' }, false).author, TEAM_NAME);
  assert.equal(toView(message, { _id: 'ffffffffffffffffffffffff', role: 'admin' }, true).author, 'Asha');
  assert.equal(toView(message, { _id: STAFF, role: 'employee' }, true).author, 'You');
  assert.equal(toView(message, { _id: STAFF, role: 'employee' }, true).mine, true);
});

test('message notifications name the order and show a short preview', () => {
  const [item] = messageNotificationItems(
    [{ _id: 'm1', order: ORDER, body: 'a'.repeat(100), links: [], createdAt: '2026-12-24T10:00:00Z' }],
    new Map([[ORDER, 'GV-1001']]),
    { title: 'New message from the team', to: (id) => `/dashboard/orders/${id}#messages` },
  );
  assert.equal(item.kind, 'message');
  assert.equal(item.to, `/dashboard/orders/${ORDER}#messages`);
  assert.match(item.detail, /^Order GV-1001 · a{79}…$/);
  const [linkOnly] = messageNotificationItems([{ _id: 'm2', order: ORDER, body: '', links: [{ url: 'https://x.y' }], createdAt: new Date() }],
    new Map(), { title: (m) => `${m._id} sent`, to: () => '/x' });
  assert.equal(linkOnly.title, 'm2 sent');
  assert.match(linkOnly.detail, /Shared a link$/);
});

test('deliverable reviews show in the team timeline and stay out of the client bell', () => {
  const order = {
    createdAt: '2026-12-01T10:00:00Z', client: CLIENT,
    fulfillmentHistory: [
      { actor: CLIENT, at: '2026-12-05T10:00:00Z', deliverableKey: '2', fromStatus: 'completed', toStatus: 'completed', changedFields: [], review: 'changes_requested' },
      { actor: CLIENT, at: '2026-12-06T10:00:00Z', deliverableKey: '1', fromStatus: 'completed', toStatus: 'completed', changedFields: [], review: 'approved' },
    ],
  };
  const events = buildOrderTimeline(order);
  assert.deepEqual(events.slice(0, 2).map((event) => [event.kind, event.title, event.detail]), [
    ['review', 'Client approved a deliverable', 'Deliverable 1'],
    ['review', 'Client asked for changes', 'Deliverable 2'],
  ]);
  const { clientNotificationItems } = require('../controllers/clientNotificationsController');
  assert.equal(clientNotificationItems([order], CLIENT).length, 0);
});

test('the review is stored on the deliverable and in the fulfillment history', () => {
  const Order = require('../models/Order');
  const deliverable = Order.schema.path('items').schema.path('serviceProgress').schema.path('deliverables').schema;
  assert.deepEqual(deliverable.path('review').schema.path('status').enumValues, ['approved', 'changes_requested']);
  assert.deepEqual(Order.schema.path('fulfillmentHistory').schema.path('review').enumValues, ['approved', 'changes_requested']);
});

test('client message and review routes are scoped to the signed-in client', () => {
  const routes = fs.readFileSync(path.resolve(__dirname, '../routes/orderRoutes.js'), 'utf8');
  assert.match(routes, /"\/staff\/:id\/messages", protect, orderStaff, messages\.listTeamOrderMessages/);
  assert.match(routes, /"\/staff\/:id\/messages", protect, orderStaff, messages\.postTeamOrderMessage/);
  assert.match(routes, /"\/admin\/:id\/messages", protect, adminOnly, messages\.postTeamOrderMessage/);
  const controller = fs.readFileSync(path.resolve(__dirname, '../controllers/orderMessagesController.js'), 'utf8');
  assert.match(controller, /team \? \{ _id: req\.params\.id \} : \{ _id: req\.params\.id, client: req\.user\._id \}/);
  const orders = fs.readFileSync(path.resolve(__dirname, '../controllers/orderController.js'), 'utf8');
  const review = orders.slice(orders.indexOf('const reviewDeliverable'), orders.indexOf('const updateServiceDelivery'));
  assert.match(review, /Order\.findOne\(\{ _id: id, client: req\.user\._id \}\)/);
  assert.match(review, /toClientVisibleOrder\(updated\)/);
});

test('asking for changes reopens the deliverable; a reopened order keeps its invoice for the client', () => {
  const orders = fs.readFileSync(path.resolve(__dirname, '../controllers/orderController.js'), 'utf8');
  const review = orders.slice(orders.indexOf('const reviewDeliverable'), orders.indexOf('const updateServiceDelivery'));
  assert.match(review, /if \(body\.decision === "changes_requested"\) \{\s*deliverable\.status = "in_progress";\s*deliverable\.completedAt = null;/);
  assert.match(review, /fromStatus, toStatus: deliverable\.status/);
  const visible = orders.slice(orders.indexOf('const toClientVisibleOrder'), orders.indexOf('const toClientVisibleOrder') + 900);
  assert.match(visible, /entry\.newStatus === "completed"/);
  assert.match(visible, /orderStatus !== "completed" && !completedBefore/);
});
