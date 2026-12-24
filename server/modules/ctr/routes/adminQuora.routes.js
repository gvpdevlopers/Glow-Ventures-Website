const express = require("express");
const QuoraAccount = require("../models/QuoraAccount");
const { fetchQuoraProfileData } = require("../services/quoraApify.service");
const { protect, isAdmin } = require("../middlewares/authMiddleware");
const { verifyQuoraNow, getQuoraVerificationStatus } = require("../controllers/adminQuoraCTR.controller");
const { runWithLock } = require("../services/verificationRun.service");
const { apifySetupProblem } = require("../services/apifySetup");
const mongoose = require("../db/mongoose");

const router = express.Router();

router.post("/verify-now", protect, isAdmin, verifyQuoraNow);
router.get("/quora/verification-status", protect, isAdmin, getQuoraVerificationStatus);

/* =========================
   CAPTURE QUORA BASELINE
   (ADMIN ONLY)
========================= */
router.post(
  "/quora-accounts/:id/capture-baseline",
  protect,
  async (req, res) => {
    try {
      const { id } = req.params;
      const { force } = req.query; // ?force=true to overwrite
      if (req.query.profile && !["1", "2"].includes(req.query.profile)) return res.status(400).json({ message: "Invalid profile number." });
      const second = req.query.profile === "2";
      const fields = second ? { url: "profileUrl2", captured: "baseline2CapturedAt", following: "baseline2Following", answers: "baseline2Answers", questions: "baseline2Questions" } : { url: "profileUrl", captured: "baselineCapturedAt", following: "baselineFollowing", answers: "baselineAnswers", questions: "baselineQuestions" };
      if (force === "true" && req.user.role !== "admin") {
        return res.status(403).json({ message: "Only an admin can overwrite an existing baseline." });
      }
      if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: "Quora account not found" });
      const setup = apifySetupProblem("quora");
      if (setup) return res.status(503).json({ success: false, message: setup.replace("Quora verification", "Baseline capture").replace("Verification", "Baseline capture") });

      const account = await QuoraAccount.findById(id);

      if (!account) {
        return res.status(404).json({ message: "Quora account not found" });
      }
      if (account.archivedAt || account.deletedAt) return res.status(409).json({ message: "Restore the account before capturing a baseline." });

      if (!account[fields.url]) {
        return res
          .status(400)
          .json({ message: "Profile URL not set for this account" });
      }

      /* ======================
         BASELINE EXISTS HANDLING
      ====================== */

      if (account[fields.captured] && force !== "true") {
        return res.status(200).json({
          success: true,
          message: "Baseline already exists",
          baseline: {
            following: account[fields.following],
            answers: account[fields.answers],
            questions: account[fields.questions],
          },
          note: "Use ?force=true to overwrite baseline",
        });
      }

      /* ======================
         FETCH PUBLIC DATA
      ====================== */
      const locked = await runWithLock("quora", async () => {
        const current = await QuoraAccount.findById(id);
        if (!current || current.archivedAt || current.deletedAt || !current[fields.url]) throw new Error("Quora account or profile is no longer active");
        if (current[fields.captured] && force !== "true") {
          return { success: true, message: "Baseline already exists" };
        }
        const profileUrl = current[fields.url];
        const apifyResult = await fetchQuoraProfileData(profileUrl);

        if (!apifyResult.success) {
          return {
          success: false,
          message: "Scraper failed — baseline not changed",
          error: apifyResult.error,
          };
        }

      const { following, answers, questions, runId } = apifyResult;

      /* ======================
         SAVE / OVERWRITE BASELINE
      ====================== */
        const capturedAt = new Date();
        const updated = await QuoraAccount.findOneAndUpdate(
          { _id: id, archivedAt: null, deletedAt: null, [fields.url]: profileUrl, ...(force !== "true" ? { [fields.captured]: null } : { [fields.captured]: current[fields.captured] }) },
          { $set: { [fields.following]: following, [fields.answers]: answers, [fields.questions]: questions, [fields.captured]: capturedAt } },
          { returnDocument: "after" }
        );
        if (!updated) throw new Error("Account or profile changed while capturing the baseline; retry after reviewing it");
        return {
        success: true,
        message:
          force === "true"
            ? "Baseline overwritten successfully"
            : "Baseline captured successfully",
        baseline: {
          following,
          answers,
          questions,
          capturedAt,
        },
        metadata: {
          apifyRunId: runId,
        },
        };
      }, { operation: "baseline" });
      if (!locked.started) return res.status(409).json({ success: false, message: "Quora verification or baseline capture is already running." });
      return res.json(locked.result);
    } catch (err) {
      console.error("❌ BASELINE CAPTURE ERROR:", err);
      return res.status(500).json({ message: "Baseline capture failed" });
    }
  }
);

module.exports = router;
