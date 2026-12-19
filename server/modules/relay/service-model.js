import mongoose from './db/mongoose.js';

const serviceSchema = new mongoose.Schema({
  serviceId: { type: String, required: true, trim: true, maxlength: 100, unique: true },
  name: { type: String, required: true, trim: true, maxlength: 200 },
  active: { type: Boolean, default: true },
}, { timestamps: true });
export const Service = mongoose.model('Service', serviceSchema);
export function serializeService(service) {
  return { id: String(service._id), serviceId: service.serviceId, name: service.name, active: service.active };
}
