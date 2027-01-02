import { Router } from 'express';
import mongoose from 'mongoose';
import { SupportRequest, serializeRequest } from './request-model.js';
import { Service } from './service-model.js';
import { ACTIONS as actions, CHANNELS, FLAGS, FLAG_NAME, STATUSES as statuses, TERMINAL as terminal, TYPES } from './vocab.js';

// Ported from SMM Support (backend/src/requests.js). People are hub accounts:
// `people.assignable()` lists who can take requests, `people.findAssignable(id)`
// checks one. req.user is the SMM Support view of the signed-in person (see index.js).
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const actor = (req) => ({ by: req.user.role === 'team' ? 'team' : 'senior', actorId: String(req.user._id), actorName: req.user.name });
const numberOrNull = (value) => value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value);
export async function getOrder(orderId) {
  if (!process.env.SMMQUALITY_API_KEY) throw new Error('SMMQuality is not configured.');
  const response = await fetch(process.env.SMMQUALITY_API_URL || 'https://www.smmquality.com/api/v2', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: process.env.SMMQUALITY_API_KEY, action: 'status', order: orderId }), signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error('SMMQuality request failed.');
  const order = await response.json();
  if (order.error) throw new Error('SMMQuality could not find this order.');
  return { orderId, charge: numberOrNull(order.charge), startCount: numberOrNull(order.start_count), status: typeof order.status === 'string' ? order.status : null, remains: numberOrNull(order.remains), currency: typeof order.currency === 'string' ? order.currency : null };
}
function orderView(order) { return { orderId: order.orderId, user: '', charge: order.charge ?? 0, link: '', startCount: order.startCount ?? 0, current: null, quantity: 0, finalQuantity: null, service: '', orderStatus: order.status ?? '', remains: order.remains ?? 0, createdAt: '', mode: '' }; }
const validOrder = (value) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 100;
export function createRequestRouter(people) {
const router = Router();
router.get('/assignees', wrap(async (_req, res) => {
  const users = await people.assignable();
  res.json({users: users.map(user => ({id: user.id, name: user.name, role: user.role}))});
}));
router.get('/', wrap(async (req, res) => {
  const limit = Math.min(500, Math.max(1, Number.parseInt(req.query.limit, 10) || 500));
  const offset = Math.max(0, Number.parseInt(req.query.offset, 10) || 0);
  const records = await SupportRequest.find({archivedAt: null}).sort({ createdAt: -1, _id: -1 }).skip(offset).limit(limit + 1);
  res.json({ requests: records.slice(0, limit).map(serializeRequest), hasMore: records.length > limit });
}));
router.post('/', wrap(async (req, res) => {
  const { orderId, type, channel, notes = '', serviceRef, assigneeId, allowDuplicate = false } = req.body ?? {};
  if (!validOrder(orderId) || !TYPES.includes(type) || !CHANNELS.includes(channel) || typeof notes !== 'string' || notes.length > 20000) return res.status(400).json({ error: 'Invalid request details.' });
  if (type === 'other' && !notes.trim()) return res.status(400).json({ error: 'Describe the issue in the note.' });
  // The service is optional, as in the sheet; when given it must be an active one.
  let service = null;
  if (serviceRef != null && serviceRef !== '') {
    if (!mongoose.isValidObjectId(serviceRef)) return res.status(400).json({ error: 'Select an active service.' });
    service = await Service.findOne({ _id: serviceRef, active: true });
    if (!service) return res.status(400).json({ error: 'This service is unavailable. Select an active service.' });
  }
  // The sheet had hundreds of repeats: an open request for the same order and issue is shown, not doubled.
  const existing = await SupportRequest.findOne({ orderId: orderId.trim(), type, archivedAt: null, status: { $nin: terminal } });
  if (existing && allowDuplicate !== true) return res.status(409).json({ error: 'This order already has an open request for this issue.', duplicateId: String(existing._id) });
  const targetId = assigneeId ?? String(req.user._id);
  if (!mongoose.isValidObjectId(targetId)) return res.status(400).json({ error: 'Select an active employee.' });
  const assignee = await people.findAssignable(targetId);
  if (!assignee) return res.status(400).json({ error: 'Employee unavailable. Select an active employee.' });
  // The order lookup helps but never blocks logging: the panel may be slow or the key unset.
  let order = null, lookupError = null;
  try { order = await getOrder(orderId.trim()); } catch (error) { lookupError = error.message; }
  const now = new Date().toISOString();
  const id = orderId.trim();
  const request = await SupportRequest.create({ orderId: id, type, channel, notes: notes.trim(), createdAt: now,
    service: service ? { ref: service._id, serviceId: service.serviceId, name: service.name } : null,
    order: { ...orderView(order ?? { orderId: id }), service: service?.name ?? '' }, smmQualityOrder: order,
    createdBy: { id: String(req.user._id), name: req.user.name }, assignedTo: { id: assignee.id, name: assignee.name },
    history: [{ at: now, action: 'Logged request', kind: 'created', ...actor(req), note: existing ? 'Logged again while an earlier request was open' : undefined }, { at: now, action: 'Assigned request', kind: 'assigned', note: `Assigned to ${assignee.name}`, ...actor(req) }],
    undo: { by: String(req.user._id), created: true } });
  res.status(201).json({ request: serializeRequest(request), lookupError });
}));
router.post('/:id/actions', wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid request.' });
  const { action, status, note, amount, version, assigneeId, outcome = 'unchanged' } = req.body ?? {};
  if (!Number.isInteger(version) || version < 0) return res.status(400).json({ error: 'A request version is required.' });
  if (!['status', 'note', 'refresh', 'assign', 'check', 'flag'].includes(action)) return res.status(400).json({ error: 'Invalid action.' });
  if (action === 'status' && (!statuses.includes(status) || (note != null && (typeof note !== 'string' || note.length > 2000)) || (amount != null && (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0)))) return res.status(400).json({ error: 'Invalid status details.' });
  if (action === 'note' && (typeof note !== 'string' || !note.trim() || note.length > 2000)) return res.status(400).json({ error: 'Invalid note.' });
  if (action === 'flag' && !FLAGS.includes(req.body?.flag)) return res.status(400).json({ error: 'Select a valid flag.' });
  if (action === 'check' && !['unchanged', 'unresolved', 'resolved'].includes(outcome)) return res.status(400).json({ error: 'Select a valid check outcome.' });
  if ((action === 'check' || action === 'assign') && note != null && (typeof note !== 'string' || note.length > 2000)) return res.status(400).json({ error: 'Invalid note.' });
  const request = await SupportRequest.findOne({ _id: req.params.id, archivedAt: null }).select('+undo');
  if (!request) return res.status(404).json({ error: 'Request not found.' });
  if (request.version !== version) return res.status(409).json({ error: 'Request changed. Reload and try again.' });
  if (action === 'check' && terminal.includes(request.status)) return res.status(400).json({ error: 'Closed requests cannot be checked.' });
  if (action === 'check' && outcome === 'unresolved' && !request.firstRaisedAt) return res.status(400).json({ error: 'Raise the request before marking a follow-up unresolved.' });
  const now = new Date().toISOString();
  const fields = ['status', 'flag', 'notes', 'firstRaisedAt', 'lastRaisedAt', 'nextCheckAt', 'lastCheckedAt', 'refundAmount', 'order', 'smmQualityOrder', 'assignedTo'];
  request.undo = { by: String(req.user._id), previous: Object.fromEntries(fields.map((field) => [field, field === 'assignedTo' ? (request.assignedTo ? {id: request.assignedTo.id, name: request.assignedTo.name} : null) : structuredClone(request.toObject()[field])])) };
  if (action === 'status') {
    if (request.status === status) return res.status(400).json({ error: 'The request already has this status.' });
    request.status = status;
    if (['in_progress', 'raised_again'].includes(status)) { request.firstRaisedAt ||= now; request.lastRaisedAt = now; request.nextCheckAt = new Date(new Date(now).getTime() + 86400000).toISOString(); }
    else if (terminal.includes(status) || ['pending', 'pending_again', 'sent_to_admin'].includes(status)) request.nextCheckAt = null;
    if (terminal.includes(status) || status === 'pending_again') request.lastCheckedAt = now;
    if (['refunded', 'made_partial'].includes(status)) request.refundAmount = amount ?? null;
    request.history.push({ at: now, action: actions[status], kind: terminal.includes(status) ? 'closed' : ['in_progress', 'raised_again'].includes(status) ? 'raised' : status === 'pending_again' ? 'checked' : 'updated', ...actor(req), note: [note?.trim(), amount != null ? `$${amount.toFixed(2)}` : ''].filter(Boolean).join(' · ') || undefined });
  } else if (action === 'flag') {
    if ((request.flag || '') === req.body.flag) return res.status(400).json({ error: 'The flag is already set to this.' });
    request.flag = req.body.flag;
    request.history.push({ at: now, action: FLAG_NAME[req.body.flag], kind: 'updated', ...actor(req) });
  } else if (action === 'note') {
    if (request.notes.length + note.length + 1 > 20000) return res.status(400).json({ error: 'Notes are too long.' });
    request.notes = request.notes ? `${request.notes}\n${note.trim()}` : note.trim();
    request.history.push({ at: now, action: 'Note added', kind: 'updated', ...actor(req), note: note.trim() });
  } else if (action === 'assign') {
    if (!mongoose.isValidObjectId(assigneeId)) return res.status(400).json({error: 'Select an active employee.'});
    const assignee = await people.findAssignable(assigneeId);
    if (!assignee) return res.status(400).json({error: 'Employee unavailable. Select an active employee.'});
    if (request.assignedTo?.id === assignee.id) return res.status(400).json({error: 'Request is already assigned to this employee.'});
    const previous = request.assignedTo?.name ?? 'Unassigned';
    request.assignedTo = { id: assignee.id, name: assignee.name };
    request.history.push({at: now, action: 'Reassigned request', kind: 'assigned', ...actor(req), note: `${previous} to ${assignee.name}`});
  } else if (action === 'check') {
    request.lastCheckedAt = now;
    const description = outcome === 'unresolved' ? 'Checked - unresolved' : outcome === 'resolved' ? 'Checked - resolved' : 'Checked request';
    request.history.push({ at: now, action: description, kind: 'checked', ...actor(req), note: note?.trim() || undefined });
    if (outcome === 'unresolved') { request.status = 'pending_again'; request.nextCheckAt = null; }
    if (outcome === 'resolved') { request.status = 'completed'; request.nextCheckAt = null; request.history.push({ at: now, action: 'Marked completed', kind: 'closed', ...actor(req) }); }
  } else {
    let order;
    try { order = await getOrder(request.orderId); } catch (error) { return res.status(502).json({ error: error.message }); }
    request.smmQualityOrder = order;
    const before = request.order || {};
    request.order = { ...before, orderId: order.orderId, charge: order.charge ?? before.charge, startCount: order.startCount ?? before.startCount, orderStatus: order.status ?? before.orderStatus, remains: order.remains ?? before.remains };
    request.history.push({ at: now, action: 'Refreshed SMMQuality order status', kind: 'updated', ...actor(req) });
  }
  try { await request.save(); } catch (error) { if (error.name === 'VersionError') return res.status(409).json({ error: 'Request changed. Reload and try again.' }); throw error; }
  res.json({ request: serializeRequest(request) });
}));
router.post('/:id/undo', wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id) || !Number.isInteger(req.body?.version)) return res.status(400).json({error: 'Invalid undo request.'});
  const request = await SupportRequest.findOne({ _id: req.params.id, archivedAt: null }).select('+undo');
  if (!request) return res.status(404).json({error:'Request not found.'});
  if (request.version !== req.body.version) return res.status(409).json({error:'Request changed. Undo is no longer available.'});
  if (!request.undo || request.undo.by !== String(req.user._id)) return res.status(409).json({error:'Undo is no longer available.'});
  if (request.undo.created) {
    request.archivedAt = new Date().toISOString();
    request.undo = null;
    request.history.push({at: request.archivedAt, action: 'Undid request creation', kind: 'undo', ...actor(req)});
    try { await request.save(); } catch (error) { if (error.name === 'VersionError') return res.status(409).json({error:'Request changed. Undo is no longer available.'}); throw error; }
    return res.json({deleted:true});
  }
  for (const [field,value] of Object.entries(request.undo.previous)) if (field !== 'history') request.set(field,value);
  request.undo = null;
  request.history.push({at: new Date().toISOString(), action: 'Undid previous change', kind: 'undo', ...actor(req)});
  try { await request.save(); } catch (error) { if (error.name === 'VersionError') return res.status(409).json({error:'Request changed. Undo is no longer available.'}); throw error; }
  res.json({request:serializeRequest(request)});
}));
return router;
}
