import { Router } from 'express';
import mongoose from 'mongoose';
import { Service, serializeService } from './service-model.js';

export function createServiceRouter() {
const router = Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const adminOnly = (req, res, next) => req.user.role === 'admin' ? next() : res.status(403).json({ error: 'Admin access required.' });
const valid = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max;
router.get('/', wrap(async (req, res) => {
  const includeInactive = req.query.all === 'true';
  const services = await Service.find(includeInactive ? {} : { active: true }).sort({ name: 1, _id: 1 });
  res.json({ services: services.map(serializeService) });
}));
router.post('/', adminOnly, wrap(async (req, res) => {
  const { serviceId, name } = req.body ?? {};
  if (!valid(serviceId, 100) || !valid(name, 200)) return res.status(400).json({ error: 'A service ID and name are required.' });
  const service = await Service.create({ serviceId: serviceId.trim(), name: name.trim() });
  res.status(201).json({ service: serializeService(service) });
}));
router.patch('/:id', adminOnly, wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid service.' });
  const { serviceId, name, active } = req.body ?? {};
  if ((serviceId !== undefined && !valid(serviceId, 100)) || (name !== undefined && !valid(name, 200)) || (active !== undefined && typeof active !== 'boolean')) return res.status(400).json({ error: 'Invalid service details.' });
  const update = {};
  if (serviceId !== undefined) update.serviceId = serviceId.trim();
  if (name !== undefined) update.name = name.trim();
  if (active !== undefined) update.active = active;
  const service = await Service.findByIdAndUpdate(req.params.id, update, { returnDocument: 'after', runValidators: true });
  if (!service) return res.status(404).json({ error: 'Service not found.' });
  res.json({ service: serializeService(service) });
}));
return router;
}
