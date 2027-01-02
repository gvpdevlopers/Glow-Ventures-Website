import mongoose from './db/mongoose.js';
import { CHANNELS, FLAGS, STATUSES, TYPES } from './vocab.js';
const requestSchema = new mongoose.Schema({
  orderId: { type: String, required: true, trim: true, maxlength: 100, index: true },
  type: { type: String, required: true, enum: TYPES },
  channel: { type: String, required: true, enum: CHANNELS },
  notes: { type: String, default: '', maxlength: 20000 },
  status: { type: String, default: 'pending', enum: STATUSES },
  flag: { type: String, default: '', enum: FLAGS },
  createdAt: { type: String, required: true },
  firstRaisedAt: { type: String, default: null }, lastRaisedAt: { type: String, default: null },
  nextCheckAt: { type: String, default: null }, lastCheckedAt: { type: String, default: null },
  service: { type: { ref: { type: mongoose.Schema.Types.ObjectId, ref: 'Service' }, serviceId: String, name: String }, default: null },
  order: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
  smmQualityOrder: { type: mongoose.Schema.Types.Mixed, default: null },
  createdBy: { type: { id: String, name: String, _id: false }, default: null },
  assignedTo: { type: { id: String, name: String, _id: false }, default: null },
  archivedAt: { type: String, default: null },
  history: [{ _id: false, at: String, action: String, by: String, actorId: String, actorName: String, kind: String, note: String }],
  refundAmount: { type: Number, default: null },
  undo: { type: mongoose.Schema.Types.Mixed, default: null, select: false },
}, { versionKey: 'version', optimisticConcurrency: true });
export const SupportRequest = mongoose.model('SupportRequest', requestSchema);
export function serializeRequest(doc) {
  const data = doc.toObject();
  data.id = String(data._id);
  delete data._id;
  delete data.undo;
  return data;
}
