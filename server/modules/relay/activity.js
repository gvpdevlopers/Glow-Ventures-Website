import { Router } from 'express';
import { SupportRequest } from './request-model.js';
// `relayPeople.everyone()` lists hub accounts with Relay access: { id, name, role, disabled }.
export function createActivityRouter(relayPeople) {
const router = Router();
router.get('/', async (_req, res, next) => {
  try {
    const [users, requests, recent] = await Promise.all([
      relayPeople.everyone(),
      SupportRequest.aggregate([{ $match: { archivedAt: null } }, { $group: { _id: { id: '$assignedTo.id', name: '$assignedTo.name', status: '$status' }, count: { $sum: 1 } } }]),
      SupportRequest.aggregate([{ $unwind: '$history' }, { $match: { 'history.actorId': { $exists: true, $ne: null } } }, { $sort: { 'history.at': -1, _id: -1 } }, { $limit: 100 }, { $project: { _id: 0, requestId: '$_id', orderId: 1, history: 1 } }]),
    ]);
    const activityCounts = await SupportRequest.aggregate([{ $unwind: '$history' }, { $match: { 'history.actorId': { $exists: true, $ne: null } } }, { $sort: { 'history.at': -1 } }, { $group: { _id: { actorId: '$history.actorId', kind: '$history.kind' }, actorName: { $first: '$history.actorName' }, count: { $sum: 1 } } }]);
    const terminal = new Set(['completed','rejected','made_partial','refunded','processed_manually']);
    const people = new Map(users.map(u => [u.id, {id:u.id, name:u.name, role:u.role, disabled:u.disabled, open:0, assigned:0, completedActions:0, actions:0}]));
    let unassigned = 0;
    for (const item of requests) {
      const ownerId = item._id.id;
      if (!ownerId) { if (!terminal.has(item._id.status)) unassigned += item.count; continue; }
      if (!people.has(ownerId)) people.set(ownerId, {id: ownerId, name: item._id.name || 'Removed employee', role: 'removed', disabled: true, open: 0, assigned: 0, completedActions: 0, actions: 0});
      const person = people.get(ownerId);
      person.assigned += item.count;
      if (!terminal.has(item._id.status)) { person.open += item.count; if (person.disabled) unassigned += item.count; }
    }
    for (const item of activityCounts) {
      if (!people.has(item._id.actorId)) people.set(item._id.actorId, {id: item._id.actorId, name: item.actorName || 'Removed employee', role: 'removed', disabled: true, open: 0, assigned: 0, completedActions: 0, actions: 0});
      const person = people.get(item._id.actorId); person.actions += item.count; if (item._id.kind === 'closed') person.completedActions += item.count;
    }
    res.json({ people: [...people.values()].sort((a,b) => a.name.localeCompare(b.name)), unassigned, recent: recent.map(item => ({ requestId:String(item.requestId), orderId:item.orderId, ...item.history })) });
  } catch (error) { next(error); }
});
return router;
}
