const express = require("express");
const router = express.Router();

const {
  createRedditAccount,
  getAllRedditAccounts,
  updateRedditAccount,
  toggleRedditStatus,
  deleteRedditAccount,
  exportRedditCSV,
} = require("../controllers/redditAccountController");

const { protect, isAdmin } = require("../middlewares/authMiddleware");

// Exports (they hold every password) and deletes are for managers.
router.get("/export/csv", protect, isAdmin, exportRedditCSV);

// The whole team (view reads; edit adds, edits and changes status).
router.get("/", protect, getAllRedditAccounts);
router.post("/", protect, createRedditAccount);
router.put("/:id", protect, updateRedditAccount);
router.patch("/:id/toggle", protect, toggleRedditStatus);

router.delete("/:id", protect, isAdmin, deleteRedditAccount);
module.exports = router;
