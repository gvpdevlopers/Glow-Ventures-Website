import mongoose from './db/mongoose.js';
const requestSchema = new mongoose.Schema({
  orderId: { type: String, required: true, trim: true, maxlength: 100, index: true },
  type: { type: String, required: true, enum: ['refill', 'speedup', 'cancellation', 'marked_completed_without_done'] },
  channel: { type: String, required: true, enum: ['whatsapp', 'website'] },
  notes: { type: String, default: '', maxlength: 20000 },
  status: { type: String, default: 'pending', enum: ['pending', 'in_progress', 'pending_again', 'raised_again', 'completed', 'rejected', 'made_partial', 'refunded', 'processed_manually'] },
  createdAt: { type: String, required: true },
  firstRaisedAt: { type: String, default: null }, lastRaisedAt: { type: String, default: null },
  nextCheckAt: { type: String, default: null }, lastCheckedAt: { type: String, default: null },
  service: { type: { ref: { type: mongoose.Schema.Types.ObjectId, ref: 'Service' }, serviceId: String, name: String }, default: null },
  order: { type: mongoose.Schema.Types.Mixed, required: true },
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
