const express = require("express");
const objectIdParam = require("../middleware/objectIdParam");

const {
  createContactSubmission,
  getContactSubmissions,
  getContactSubmissionById,
  updateContactSubmissionStatus,
  deleteContactSubmission,
} = require("../controllers/contactSubmissionController");

const protect = require("../middleware/auth");
const adminOnly = require("../middleware/admin");
const contactLimit = require("../middleware/contactLimit");

const router = express.Router();
router.param("id", objectIdParam("contact submission"));

router.post("/", contactLimit, createContactSubmission);

router.use(protect, adminOnly);

router.get("/", getContactSubmissions);
router.get("/:id", getContactSubmissionById);
router.patch("/:id/status", updateContactSubmissionStatus);
router.delete("/:id", deleteContactSubmission);

module.exports = router;
