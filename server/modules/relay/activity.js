import { Router } from 'express';
import { SupportRequest } from './request-model.js';
import { TERMINAL } from './vocab.js';
// `relayPeople.everyone()` lists hub accounts with SMM Support access: { id, name, role, disabled }.
export function createActivityRouter(relayPeople) {
const router = Router();
router.get('/', async (req, res, next) => {
  try {
    // ?days=N (1-90): actions recorded since the start of the day N-1 days ago (UTC), up to 1000.
    // Without it, the latest 100, as before.
    const days = Number.parseInt(req.query.days, 10);
    const since = Number.isInteger(days) && days >= 1 && days <= 90 ? new Date(Date.now() - (days - 1) * 86400000).toISOString().slice(0, 10) : null;
    const inWindow = since ? { 'history.at': { $gte: since } } : {};
    const [users, requests, recent] = await Promise.all([
      relayPeople.everyone(),
      SupportRequest.aggregate([{ $match: { archivedAt: null } }, { $group: { _id: { id: '$assignedTo.id', name: '$assignedTo.name', status: '$status' }, count: { $sum: 1 } } }]),
      SupportRequest.aggregate([{ $unwind: '$history' }, { $match: { 'history.actorId': { $exists: true, $ne: null }, ...inWindow } }, { $sort: { 'history.at': -1, _id: -1 } }, { $limit: since ? 1000 : 100 }, { $project: { _id: 0, requestId: '$_id', orderId: 1, history: 1 } }]),
    ]);
    const activityCounts = await SupportRequest.aggregate([{ $unwind: '$history' }, { $match: { 'history.actorId': { $exists: true, $ne: null } } }, { $sort: { 'history.at': -1 } }, { $group: { _id: { actorId: '$history.actorId', kind: '$history.kind' }, actorName: { $first: '$history.actorName' }, count: { $sum: 1 } } }]);
    const terminal = new Set(TERMINAL);
    const people = new Map(users.map(u => [u.id, {id:u.id, name:u.name, role:u.role, disabled:u.disabled, open:0, assigned:0, completedActions:0, actions:0, added:0}]));
    let unassigned = 0;
    for (const item of requests) {
      const ownerId = item._id.id;
      if (!ownerId) { if (!terminal.has(item._id.status)) unassigned += item.count; continue; }
      if (!people.has(ownerId)) people.set(ownerId, {id: ownerId, name: item._id.name || 'Removed employee', role: 'removed', disabled: true, open: 0, assigned: 0, completedActions: 0, actions: 0, added: 0});
      const person = people.get(ownerId);
      person.assigned += item.count;
      if (!terminal.has(item._id.status)) { person.open += item.count; if (person.disabled) unassigned += item.count; }
    }
    for (const item of activityCounts) {
      if (!people.has(item._id.actorId)) people.set(item._id.actorId, {id: item._id.actorId, name: item.actorName || 'Removed employee', role: 'removed', disabled: true, open: 0, assigned: 0, completedActions: 0, actions: 0, added: 0});
      const person = people.get(item._id.actorId); person.actions += item.count; if (item._id.kind === 'closed') person.completedActions += item.count; if (item._id.kind === 'created') person.added += item.count;
    }
    res.json({ since, people: [...people.values()].sort((a,b) => a.name.localeCompare(b.name)), unassigned, recent: recent.map(item => ({ requestId:String(item.requestId), orderId:item.orderId, ...item.history })) });
  } catch (error) { next(error); }
});
return router;
}
