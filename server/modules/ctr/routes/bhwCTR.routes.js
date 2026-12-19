const express = require("express");
const {
  runBHWCTRCheck,
  getBHWCTRStatus,
  getBHWCTRHistory,
  getBHWCTRDahboard,
} = require("../controllers/bhwCTRController");
const { protect, isAdmin } = require("../middlewares/authMiddleware");

const router = express.Router();

// These had no sign-in check in the old app. In the hub they are for CTR managers.
router.use(protect, isAdmin);

router.post("/run/:bhwAccountId", runBHWCTRCheck);
router.get("/status", getBHWCTRStatus);
router.get("/history/:bhwAccountId", getBHWCTRHistory);
router.get("/dashboard", getBHWCTRDahboard);

module.exports = router;
