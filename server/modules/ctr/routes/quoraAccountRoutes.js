const express = require("express");
const router = express.Router();

const {
  createQuoraAccount,
  getMyQuoraAccounts,
  getAllQuoraAccounts,
  updateQuoraAccount,
  toggleQuoraStatus,
  deleteQuoraAccount,
  exportQuoraCSV,
  getQuoraArchive,
  bulkQuoraAccounts,
} = require("../controllers/quoraAccountController");

const { protect, isAdmin } = require("../middlewares/authMiddleware");

// ADMIN ONLY (STATIC FIRST)
router.get("/export/csv", protect, exportQuoraCSV);
router.get("/archive", protect, getQuoraArchive);
router.post("/bulk", protect, bulkQuoraAccounts);

// GLOBAL (ADMIN + EMPLOYEE)
router.get("/", protect, getAllQuoraAccounts);
router.post("/", protect, createQuoraAccount);

// ADMIN ONLY (DYNAMIC LAST)
router.put("/:id", protect, updateQuoraAccount);
router.patch("/:id/toggle", protect, toggleQuoraStatus);
router.delete("/:id", protect, deleteQuoraAccount);

module.exports = router;
