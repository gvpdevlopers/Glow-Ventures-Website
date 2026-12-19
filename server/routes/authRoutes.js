const express = require("express");

const {
  login,
  logout,
  getMe,
  checkInvite,
  acceptInvite,
} = require("../controllers/authController");

const protect = require("../middleware/auth");
const loginLimit = require("../middleware/loginLimit");
const inviteLimit = require("../middleware/inviteLimit");

const router = express.Router();

router.post("/login", loginLimit, login);

// Invite links carry a secret, so they are rate limited like login.
router.get("/invite/:token", inviteLimit, checkInvite);
router.post("/invite/accept", inviteLimit, acceptInvite);

router.post("/logout", protect, logout);

router.get("/me", protect, getMe);

module.exports = router;
