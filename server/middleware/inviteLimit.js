const crypto = require("crypto");
const RateBucket = require("../models/RateBucket");

// Invite links carry a secret, so guessing is limited per address like login.
const WINDOW_MS = 15 * 60 * 1000;
const LIMIT = 30;

module.exports = async (req, res, next) => {
  const windowId = Math.floor(Date.now() / WINDOW_MS);
  try {
    const hash = crypto.createHash("sha256").update(String(req.ip)).digest("hex");
    const bucket = await RateBucket.findOneAndUpdate(
      { _id: `invite:${hash}:${windowId}` },
      { $inc: { count: 1 }, $set: { expiresAt: new Date((windowId + 1) * WINDOW_MS) } },
      { upsert: true, returnDocument: "after" },
    );
    if (bucket.count > LIMIT) {
      res.set("Retry-After", String(Math.ceil(((windowId + 1) * WINDOW_MS - Date.now()) / 1000)));
      return res.status(429).json({ success: false, message: "Too many attempts. Please try again later." });
    }
    return next();
  } catch (error) {
    console.error("Invite rate limit unavailable:", error);
    return res.status(503).json({ success: false, message: "Temporarily unavailable. Please try again." });
  }
};
