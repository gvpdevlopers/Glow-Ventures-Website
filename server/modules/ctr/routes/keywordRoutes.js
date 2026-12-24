const express = require("express");
const {
  createKeyword,
  getAllKeywords,
  deleteKeyword,
  exportKeywords,
} = require("../controllers/keywordController");

const { protect, isAdmin } = require("../middlewares/authMiddleware");

const router = express.Router();

// Everyone reads; managers add (one or many), remove and export.
router.get("/", protect, getAllKeywords);
router.get("/export/csv", protect, isAdmin, exportKeywords);
router.post("/", protect, isAdmin, createKeyword);
router.delete("/:id", protect, isAdmin, deleteKeyword);

module.exports = router;
