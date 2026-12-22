const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const {
  AUTH_COOKIE_NAME,
  AUTH_SESSION_MAX_AGE,
  getAuthCookieOptions,
} = require("../utils/authSession");
const { describeModules } = require("../utils/moduleAccess");
const { hashInviteToken, isWellFormedToken, MIN_PASSWORD_LENGTH } = require("../utils/invites");
const { logActivity } = require("../utils/activity");

// What the hub screens need about the signed-in person: owner status and the
// modules they can open, with names and where each one lives.
const hubSummary = (user) => ({
  isOwner: user.role === "admin" && user.isOwner === true,
  modules: describeModules(user),
});

const login = async (req, res) => {
  try {
    const { identifier, password } = req.body;

    // Validate input
    if (!identifier || !password) {
      return res.status(400).json({
        success: false,
        message: "Username/email and password are required.",
      });
    }

    // Find user by email OR username
    const user = await User.findOne({
      $or: [
        { email: identifier.toLowerCase() },
        { username: identifier.toLowerCase() },
      ],
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid username/email or password.",
      });
    }

    // Check account status
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account has been deactivated.",
      });
    }

    // Compare password
    const isPasswordValid = await bcrypt.compare(
      password,
      user.password
    );

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid username/email or password.",
      });
    }

    const tokenVersion = Number(user.tokenVersion || 0);
    const token = jwt.sign(
      {
        userId: user._id,
        role: user.role,
        tokenVersion,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: Math.floor(AUTH_SESSION_MAX_AGE / 1000),
      }
    );

    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());

    // Best effort: a failed timestamp must not block signing in.
    User.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } })
      .catch((error) => console.error("lastLoginAt update failed:", error.message));

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        username: user.username,
        role: user.role,
        allowMonthEndPayment: user.role === "client" && user.allowMonthEndPayment === true,
        hub: hubSummary(user),
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      success: false,
      message: "Something went wrong while logging in.",
    });
  }
};

const logout = async (req, res) => {
  try {
    await User.updateOne(
      { _id: req.user._id },
      { $inc: { tokenVersion: 1 } },
    );

    const { maxAge: _maxAge, ...clearCookieOptions } =
      getAuthCookieOptions();
    res.clearCookie(AUTH_COOKIE_NAME, clearCookieOptions);

    return res.status(200).json({
      success: true,
      message: "Logged out successfully.",
    });
  } catch (error) {
    console.error("Logout error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to log out. Please try again.",
    });
  }
};

const getMe = async (req, res) => {
  try {
    // Session internals stay on the server.
    const user = await User.findById(req.user.userId).select(
      "-password -tokenVersion -__v"
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      user: { ...user.toObject(), hub: hubSummary(user) },
    });
  } catch (error) {
    console.error("Get user error:", error);

    return res.status(500).json({
      success: false,
      message: "Something went wrong.",
    });
  }
};

const findInvitedUser = async (token) => {
  if (!isWellFormedToken(token)) return null;
  const user = await User.findOne({ inviteTokenHash: hashInviteToken(token) })
    .select("+inviteTokenHash +inviteExpiresAt name isActive role");
  if (!user || !user.isActive || !user.inviteExpiresAt || user.inviteExpiresAt.getTime() < Date.now()) return null;
  return user;
};

const INVALID_INVITE = "This invite link is invalid or has expired. Ask your admin for a new one.";

// GET /api/auth/invite/:token  -> the name to greet, so the page can confirm the link works.
const checkInvite = async (req, res) => {
  try {
    const user = await findInvitedUser(req.params.token);
    if (!user) return res.status(404).json({ success: false, message: INVALID_INVITE });
    return res.json({ success: true, name: user.name, minPasswordLength: MIN_PASSWORD_LENGTH });
  } catch (error) {
    console.error("Check invite error:", error);
    return res.status(500).json({ success: false, message: "Unable to check this invite link." });
  }
};

// POST /api/auth/invite/accept  { token, password }
// Sets the password, uses up the link and signs out any other sessions.
const acceptInvite = async (req, res) => {
  try {
    const { token, password } = req.body || {};
    if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH || Buffer.byteLength(password) > 72) {
      return res.status(400).json({ success: false,
        message: `Use a password of at least ${MIN_PASSWORD_LENGTH} characters.` });
    }
    const user = await findInvitedUser(token);
    if (!user) return res.status(404).json({ success: false, message: INVALID_INVITE });
    const passwordHash = await bcrypt.hash(password, 10);
    // Match on the hash again so two tabs cannot both use the same link.
    const result = await User.updateOne(
      { _id: user._id, inviteTokenHash: user.inviteTokenHash },
      { $set: { password: passwordHash }, $unset: { inviteTokenHash: "", inviteExpiresAt: "" }, $inc: { tokenVersion: 1 } },
    );
    if (result.modifiedCount !== 1) return res.status(404).json({ success: false, message: INVALID_INVITE });
    await logActivity({ user: { _id: user._id, name: user.name }, ip: req.ip }, { action: "user.invite_accepted", target: user });
    return res.json({ success: true, message: "Password set. You can log in now." });
  } catch (error) {
    console.error("Accept invite error:", error);
    return res.status(500).json({ success: false, message: "Unable to set your password." });
  }
};

module.exports = {
  login,
  logout,
  getMe,
  checkInvite,
  acceptInvite,
};
