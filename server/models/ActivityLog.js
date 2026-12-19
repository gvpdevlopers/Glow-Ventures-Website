const mongoose = require("mongoose");

// Who changed what, for whom and when. Written by utils/activity.js and read by
// owners on the admin Activity log screen. Entries are kept for 12 months, then
// MongoDB removes them automatically (the TTL index below).
const activityLogSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    actorName: { type: String, trim: true },
    action: { type: String, required: true, trim: true },
    module: { type: String, default: "core", trim: true },
    targetUser: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    targetName: { type: String, trim: true },
    details: { type: mongoose.Schema.Types.Mixed },
    ip: { type: String, trim: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const RETENTION_DAYS = 365;
// Also serves newest-first sorting: MongoDB reads a single-field index both ways.
activityLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: RETENTION_DAYS * 24 * 60 * 60 });
activityLogSchema.index({ module: 1, createdAt: -1 });
activityLogSchema.index({ actor: 1, createdAt: -1 });

module.exports = mongoose.model("ActivityLog", activityLogSchema);
