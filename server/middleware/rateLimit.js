const crypto = require("crypto");
const RateBucket = require("../models/RateBucket");

/**
 * Limits a public, no-login endpoint to `limit` requests per visitor address in
 * each window, so scripted floods can't fill a database. Addresses are stored
 * only as hashes, and each count expires with its window.
 */
module.exports = function rateLimit({ name, limit, windowMs = 60 * 60 * 1000, message }) {
  return async (req, res, next) => {
    const windowId = Math.floor(Date.now() / windowMs);
    try {
      const hash = crypto.createHash("sha256").update(String(req.ip)).digest("hex");
      const bucket = await RateBucket.findOneAndUpdate(
        { _id: `${name}:${hash}:${windowId}` },
        { $inc: { count: 1 }, $set: { expiresAt: new Date((windowId + 1) * windowMs) } },
        { upsert: true, returnDocument: "after" },
      );
      if (bucket.count > limit) {
        res.set("Retry-After", String(Math.ceil(((windowId + 1) * windowMs - Date.now()) / 1000)));
        return res.status(429).json({ message });
      }
      return next();
    } catch (error) {
      console.error(`Rate limit (${name}) unavailable:`, error.message);
      return res.status(503).json({ message: "Temporarily unavailable. Please try again in a minute." });
    }
  };
};
