const express = require("express");
const router = express.Router();

const {
  createQuoraAccount,
  getAllQuoraAccounts,
  updateQuoraAccount,
  toggleQuoraStatus,
  deleteQuoraAccount,
  exportQuoraCSV,
  getQuoraArchive,
  bulkQuoraAccounts,
} = require("../controllers/quoraAccountController");

const { protect, isAdmin } = require("../middlewares/authMiddleware");

// Exports hold every password: managers only. Static paths before /:id.
router.get("/export/csv", protect, isAdmin, exportQuoraCSV);
router.get("/archive", protect, getQuoraArchive);
router.post("/bulk", protect, bulkQuoraAccounts);

// GLOBAL (ADMIN + EMPLOYEE)
router.get("/", protect, getAllQuoraAccounts);
router.post("/", protect, createQuoraAccount);

router.put("/:id", protect, updateQuoraAccount);
router.patch("/:id/toggle", protect, toggleQuoraStatus);
// Removing accounts is for managers (bulk "delete" checks the same).
router.delete("/:id", protect, isAdmin, deleteQuoraAccount);

module.exports = router;
