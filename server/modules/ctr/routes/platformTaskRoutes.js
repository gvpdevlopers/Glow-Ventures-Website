const express = require("express");
const {
  createTask,
  getAllTasks,
  deleteTask,
  exportTasks,
} = require("../controllers/platformTaskController");

const { protect, isAdmin } = require("../middlewares/authMiddleware");

const router = express.Router();

// Everyone reads; managers add (one or many), remove and export.
router.get("/", protect, getAllTasks);
router.get("/export/csv", protect, isAdmin, exportTasks);
router.post("/", protect, isAdmin, createTask);
router.delete("/:id", protect, isAdmin, deleteTask);

module.exports = router;
