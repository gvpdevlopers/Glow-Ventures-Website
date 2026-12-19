// models/QuoraCTRCheck.js
const mongoose = require("../db/mongoose");

const quoraCTRCheckSchema = new mongoose.Schema(
  {
    /* ======================
       REFERENCES
    ====================== */

    quoraAccountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "QuoraAccount",
      required: true,
    },

    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    date: {
      type: String, // YYYY-MM-DD
      required: true,
    },
    profileResults: { type: mongoose.Schema.Types.Mixed, default: {} },
    claimMode: { type: String, default: null },
    legacySnapshot: { type: mongoose.Schema.Types.Mixed, default: null },
    baselineFollowing: { type: Number, default: null },
    baselineAnswers: { type: Number, default: null },
    baselineQuestions: { type: Number, default: null },

    /* ======================
       EXPECTED (RULES SNAPSHOT)
       — frozen per day
    ====================== */

    expected: {
      minAnswers: {
        type: Number,
        default: 1,
      },
      answerFrequencyDays: {
        type: Number,
        default: 15,
      },
    },

    /* ======================
       ACTUAL (APIFY RESULT)
    ====================== */

    actual: {
      followingBefore: { type: Number, default: 0 },
      followingAfter: { type: Number, default: 0 },
      followingDelta: { type: Number, default: 0 },

      answersBefore: { type: Number, default: 0 },
      answersAfter: { type: Number, default: 0 },
      answersDelta: { type: Number, default: 0 },

      questionsBefore: { type: Number, default: 0 },
      questionsAfter: { type: Number, default: 0 },
      questionsDelta: { type: Number, default: 0 },

      newAnswersCount: { type: Number, default: 0 },
      lastAnswerDate: { type: Date, default: null },
      upvotesDelta: { type: Number, default: 0 },
    },

    activityMeta: {
  followingValidTill: { type: Date, default: null },
  answersValidTill: { type: Date, default: null },
  questionsValidTill: { type: Date, default: null },
},


    /* ======================
       MANUAL DECLARATION
       (EMPLOYEE CHECKBOX)
    ====================== */

    manual: {
      markedDone: {
        type: Boolean,
        default: false,
      },

      notes: {
        type: String,
        default: "",
      },
    },

    /* ======================
       FINAL SYSTEM DECISION
    ====================== */

    status: {
      type: String,
      enum: ["pending", "done", "not_done", "partial", "suspicious", "unavailable"],
      default: "pending",
    },

    /* ======================
       SYSTEM / DEBUG
    ====================== */

    metadata: {
      attemptedAt: { type: Date, default: null },
      apifyRunId: {
        type: String,
        default: null,
      },

      error: {
        type: String,
        default: null,
      },

      verifiedAt: {
        type: Date,
        default: null,
      },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("QuoraCTRCheck", quoraCTRCheckSchema);
