// models/QuoraAccount.js
const mongoose = require("../db/mongoose");
const { secretFields } = require("../utils/secretFields");

const quoraAccountSchema = new mongoose.Schema(
  {
    /* ======================
       EXISTING FIELDS (DO NOT CHANGE)
    ====================== */

    ownerEmployeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    userId: {
      type: String,
      required: true,
    },

    // Archive and deletion preserve the record and its historical references.
    archivedAt: { type: Date, default: null },
    archivedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    archiveReason: { type: String, default: "" },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

    // First User
    name1: { type: String, required: true },
    email1: { type: String, required: true },
    password1: { type: String, required: true },

    // Second User
    name2: { type: String, default: "" },
    email2: { type: String, default: "" },
    password2: { type: String, default: "" },

    profileStatus1: { type: String, enum: ["working", "suspicious", "not_working"], default: null },
    profileStatus2: { type: String, enum: ["working", "suspicious", "not_working"], default: null },

    status: {
      type: String,
      enum: ["working", "suspicious", "not_working"],
      default: "working",
    },

    lastCheckedAt: {
      type: Date,
      default: null,
    },

    ctrDone: {
      type: Boolean,
      default: false,
    },

    /* ======================
       NEW FIELDS (NON-BREAKING)
       FOR QUORA CTR VERIFICATION
    ====================== */

    profileUrl: {
      type: String,
      trim: true,
      default: null,
    },

    profileUrl2: { type: String, trim: true, default: null },
    baseline2Following: { type: Number, default: null },
    baseline2Answers: { type: Number, default: null },
    baseline2Questions: { type: Number, default: null },
    baseline2CapturedAt: { type: Date, default: null },

    username: {
      type: String,
      trim: true,
      default: null,
    },

    // BASELINE SNAPSHOT (Apify)
    baselineAnswersCount: {
      type: Number,
      default: null,
    },

    baselineLastAnswerDate: {
      type: Date,
      default: null,
    },

    baselineCapturedAt: {
      type: Date,
      default: null,
    },

    baselineFollowing: { type: Number, default: null },
    baselineAnswers: { type: Number, default: null },
    baselineQuestions: { type: Number, default: null },

    // INTERNAL FLAGS (SAFE EXTENSION)
    verificationEnabled: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

// Platform passwords are stored encrypted (utils/secretFields.js).
quoraAccountSchema.plugin(secretFields, { fields: ["password1", "password2"] });

module.exports = mongoose.model("QuoraAccount", quoraAccountSchema);
