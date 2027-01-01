// SMM Support module for Glow Hub (Phase 3). The hub mounts createRelayRouter()
// at /api/m/support behind its login and module check (server/server.js), so
// every request has a signed-in person with SMM Support at view or more, and every
// change has edit or more.
//
// Levels: manage = admin (services, team activity, team roles), edit = works
// requests as Team or Senior (set by a manager), view = reads only.
import express from 'express';
import security from '../../middleware/security.js';
const { rejectUnsafeKeys } = security;
import mongoose from './db/mongoose.js';
import { RelayProfile } from './profile-model.js';
import { SupportRequest } from './request-model.js';
import { createRequestRouter } from './requests.js';
import { createServiceRouter } from './services.js';
import { createActivityRouter } from './activity.js';
import { createSmmQualityRouter } from './smmquality.js';
import { createTeamRouter } from './team.js';

const TERMINAL = ['completed', 'rejected', 'made_partial', 'refunded', 'processed_manually'];
const NOTE_TITLE = { created: 'New request', assigned: 'Assigned to you', raised: 'Raised again', checked: 'Check due again' };
const TYPE_NAME = { refill: 'Refill', speedup: 'Speed-up', cancellation: 'Cancellation', marked_completed_without_done: 'Marked complete but not done' };

const databaseReady = (req, res, next) => mongoose.connection.readyState === 1
  ? next()
  : res.status(503).json({ error: 'The SMM Support database is unavailable. Try again shortly.' });

const managersOnly = (req, res, next) => req.user.role === 'admin'
  ? next()
  : res.status(403).json({ error: 'This needs manage access to SMM Support. Ask an owner.' });

/** SMM Support's role for one hub person, from their hub level and stored SMM Support role. */
export const relayRole = (level, storedRole) => (level === 'manage' ? 'admin' : level === 'view' ? 'viewer' : storedRole === 'senior' ? 'senior' : 'team');

/**
 * @param listPeople  async () => hub accounts that may have SMM Support access
 * @param levelOf     (hubUser) => "view" | "edit" | "manage" | null
 * @param profiles    optional store of SMM Support roles (tests pass an in-memory one)
 */
export function createRelayRouter({ listPeople, levelOf, profiles = mongoProfiles }) {
  const everyone = async () => {
    const [users, roles] = await Promise.all([listPeople(), profiles.all()]);
    return users
      .map((user) => {
        const level = levelOf(user);
        if (!level) return null;
        const id = String(user._id);
        return { id, name: user.name, email: user.email || '', level, role: relayRole(level, roles.get(id)), disabled: false };
      })
      .filter(Boolean)
      .sort((a, b) => a.name.localeCompare(b.name));
  };
  const assignable = async () => (await everyone()).filter((person) => person.role !== 'viewer');
  const people = {
    everyone,
    assignable,
    findAssignable: async (id) => (await assignable()).find((person) => person.id === String(id)) || null,
  };

  const router = express.Router();
  router.use(express.json({ limit: '256kb' }), rejectUnsafeKeys);
  router.get('/health', (_req, res) => res.json({ database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }));
  router.use(databaseReady);

  // From here on req.user is the SMM Support view of the person; the hub account stays on req.hubUser.
  router.use(async (req, res, next) => {
    try {
      const level = levelOf(req.user);
      const stored = level === 'edit' ? await profiles.get(String(req.user._id)) : null;
      req.hubUser = req.user;
      req.user = { _id: req.user._id, name: req.user.name, email: req.user.email || '', role: relayRole(level, stored) };
      next();
    } catch (error) { next(error); }
  });

  router.get('/me', async (req, res, next) => {
    try {
      // The hub session carries no email; the account list does.
      const email = (await everyone()).find((person) => person.id === String(req.user._id))?.email || '';
      res.json({ user: { id: String(req.user._id), name: req.user.name, email, role: req.user.role } });
    } catch (error) { next(error); }
  });
  // Counts for the hub home: open requests, and those assigned to the signed-in person.
  router.get('/summary', async (req, res, next) => {
    try {
      const open = { archivedAt: null, status: { $nin: TERMINAL } };
      // Requests this person closed today: finished now, with a step of theirs since the office day began.
      const dayStart = new Date(`${new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())}T00:00:00+05:30`).toISOString();
      const [openCount, mine, clearedToday, openList, mineFirst] = await Promise.all([
        SupportRequest.countDocuments(open),
        SupportRequest.countDocuments({ ...open, 'assignedTo.id': String(req.user._id) }),
        SupportRequest.countDocuments({ status: { $in: TERMINAL }, history: { $elemMatch: { actorId: String(req.user._id), kind: 'closed', at: { $gte: dayStart } } } }),
        SupportRequest.find(open).select('status firstRaisedAt nextCheckAt assignedTo').lean(),
        // The first few on this person's name, longest waiting first, so Home can name them.
        SupportRequest.find({ ...open, 'assignedTo.id': String(req.user._id) }).sort({ firstRaisedAt: 1, createdAt: 1 }).limit(3)
          .select('orderId type status order.user service.name firstRaisedAt createdAt').lean(),
      ]);
      // "Need action" and "overdue checks" as the request list works them out (client lib/time.ts urgency),
      // so the count on Home matches the tab its link opens.
      const now = Date.now();
      const HOUR = 3600000;
      const checking = (r) => ['in_progress', 'raised_again'].includes(r.status) && r.nextCheckAt && Number.isFinite(new Date(r.nextCheckAt).getTime());
      const overdueChecks = openList.filter((r) => checking(r) && new Date(r.nextCheckAt).getTime() <= now).length;
      const needAction = openList.filter((r) => (r.firstRaisedAt && now - new Date(r.firstRaisedAt).getTime() >= 72 * HOUR)
        || (checking(r) && new Date(r.nextCheckAt).getTime() - now <= 2 * HOUR)
        || ['pending', 'pending_again'].includes(r.status)).length;
      const unassigned = openList.filter((r) => !r.assignedTo?.id).length;
      const mineList = mineFirst.map((r) => ({ id: String(r._id), orderId: r.orderId, type: TYPE_NAME[r.type] || r.type,
        customer: r.order?.user || null, service: r.service?.name || null, since: r.firstRaisedAt || r.createdAt }));
      res.set('Cache-Control', 'no-store').json({ open: openCount, mine, mineList, clearedToday, needAction, overdueChecks, unassigned,
        // Admins and seniors hand requests out, so Home shows them the team's queue too.
        canManage: ['admin', 'senior'].includes(req.user.role) });
    } catch (error) { next(error); }
  });
  // The bell in the hub top bar: open requests assigned to the signed-in person,
  // newest activity first. Read state is kept by the browser.
  router.get('/notifications', async (req, res, next) => {
    try {
      const records = await SupportRequest.find({ archivedAt: null, status: { $nin: TERMINAL }, 'assignedTo.id': String(req.user._id) })
        .sort({ createdAt: -1 }).limit(15).lean();
      const items = records.map((record) => {
        const last = record.history?.[record.history.length - 1];
        return {
          id: `relay:${record._id}:${last?.at || record.createdAt}`,
          module: 'relay',
          kind: 'request',
          title: `${NOTE_TITLE[last?.kind] || last?.action || 'Request'} · order ${record.orderId}`,
          detail: [TYPE_NAME[record.type] || record.type, record.service?.name].filter(Boolean).join(' · '),
          at: last?.at || record.createdAt,
          to: '/m/support',
        };
      });
      res.set('Cache-Control', 'no-store').json({ items });
    } catch (error) { next(error); }
  });
  router.use('/requests', createRequestRouter(people));
  router.use('/services', createServiceRouter());
  router.use('/smmquality', createSmmQualityRouter());
  router.use('/admin/activity', managersOnly, createActivityRouter(people));
  router.use('/team', managersOnly, createTeamRouter(people, profiles));
  router.use((_req, res) => res.status(404).json({ error: 'Not found.' }));
  // eslint-disable-next-line no-unused-vars
  router.use((err, _req, res, _next) => {
    if (err.code === 11000) return res.status(409).json({ error: err.keyPattern?.serviceId ? 'A service with this ID already exists.' : 'A record with this unique value already exists.' });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request is too large.' });
    console.error('SMM Support request failed:', err.message);
    res.status(500).json({ error: 'Internal server error.' });
  });
  return router;
}

/** SMM Support roles stored in the module's database. */
export const mongoProfiles = {
  async all() { return new Map((await RelayProfile.find().lean()).map((profile) => [profile._id, profile.role])); },
  async get(id) { return (await RelayProfile.findById(id).lean())?.role || null; },
  async set(id, role) { await RelayProfile.updateOne({ _id: id }, { $set: { role } }, { upsert: true }); },
};

/** Connects the SMM Support database. Never throws: the routes answer 503 until it works. */
export async function connectRelay(uri) {
  if (!uri) {
    console.warn('SMM Support: MONGODB_URI_RELAY is not set; the module stays offline.');
    return false;
  }
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
    return true;
  } catch (error) {
    console.error('SMM Support: MongoDB connection failed:', error.message);
    return false;
  }
}
