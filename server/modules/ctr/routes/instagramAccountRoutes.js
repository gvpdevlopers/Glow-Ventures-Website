const express = require("express");
const router = express.Router();
const {
  createInstagramAccount,
  getAllInstagramAccounts,
  updateInstagramAccount,
  toggleInstagramStatus,
  deleteInstagramAccount,
  exportInstagramCSV,
} = require("../controllers/instagramAccountController");

const { protect, isAdmin } = require("../middlewares/authMiddleware");

// Exports (they hold every password) and deletes are for managers.
router.get("/export/csv", protect, isAdmin, exportInstagramCSV);

// The whole team (view reads; edit adds, edits and changes status).
router.get("/", protect, getAllInstagramAccounts);
router.post("/", protect, createInstagramAccount);
router.patch("/:id/toggle", protect, toggleInstagramStatus);
router.put("/:id", protect, updateInstagramAccount);

router.delete("/:id", protect, isAdmin, deleteInstagramAccount);

module.exports = router;
