const mongoose = require("mongoose");
const { SERVICE_GROUPS } = require("../utils/serviceAccess");
const { LEVELS, MODULE_KEYS } = require("../modules/registry");

const serviceAccessSchema = new mongoose.Schema({
  mode: { type: String, enum: ["groups", "selected"], required: true },
  groups: { type: [{ type: String, enum: SERVICE_GROUPS }], default: [] },
  serviceIds: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Service" }], default: [] },
}, { _id: false });

// Glow Hub module access: which modules a person can open, and at what level.
// The rules live in utils/moduleAccess.js; module keys come from modules/registry.js.
const moduleAccessSchema = new mongoose.Schema({
  key: { type: String, enum: MODULE_KEYS, required: true },
  level: { type: String, enum: LEVELS, required: true },
}, { _id: false });

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      trim: true,
      lowercase: true,
      unique: true,
      sparse: true,
    },

    username: {
      type: String,
      trim: true,
      lowercase: true,
      unique: true,
      sparse: true,
    },

    password: {
      type: String,
      required: true,
      minlength: 6,
    },

    role: {
      type: String,
      enum: ["client", "employee", "admin"],
      default: "client",
    },

    allowMonthEndPayment: {
      type: Boolean,
      default: false,
    },

    serviceAccess: {
      type: serviceAccessSchema,
      default: () => ({ mode: "groups", groups: ["content"], serviceIds: [] }),
    },

    // Owners are admins who can manage other admins and read the activity log.
    isOwner: {
      type: Boolean,
      default: false,
    },

    // Left unset on accounts made before Glow Hub, so they keep their old access
    // until scripts/migrateHubAccess.js writes an explicit list (see moduleAccess.js).
    modules: {
      type: [moduleAccessSchema],
      default: undefined,
    },

    lastLoginAt: {
      type: Date,
    },

    // One-time link for setting a password. Only the SHA-256 hash is stored.
    inviteTokenHash: {
      type: String,
      select: false,
    },

    inviteExpiresAt: {
      type: Date,
      select: false,
    },

    tokenVersion: {
      type: Number,
      default: 0,
      min: 0,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("User", userSchema);
