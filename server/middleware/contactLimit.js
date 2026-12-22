const crypto = require("crypto");
const RateBucket = require("../models/RateBucket");

// The public contact form needs no login, so it is limited per address to keep
// scripted floods out of the enquiries inbox.
const WINDOW_MS = 60 * 60 * 1000;
const LIMIT = 8;

module.exports = async (req, res, next) => {
  const windowId = Math.floor(Date.now() / WINDOW_MS);
  try {
    const hash = crypto.createHash("sha256").update(String(req.ip)).digest("hex");
    const bucket = await RateBucket.findOneAndUpdate(
      { _id: `contact:${hash}:${windowId}` },
      { $inc: { count: 1 }, $set: { expiresAt: new Date((windowId + 1) * WINDOW_MS) } },
      { upsert: true, returnDocument: "after" },
    );
    if (bucket.count > LIMIT) {
      res.set("Retry-After", String(Math.ceil(((windowId + 1) * WINDOW_MS - Date.now()) / 1000)));
      return res.status(429).json({ success: false, message: "Too many enquiries from this connection. Please try again later or message us on WhatsApp." });
    }
    return next();
  } catch (error) {
    console.error("Contact rate limit unavailable:", error);
    return res.status(503).json({ success: false, message: "Temporarily unavailable. Please try again." });
  }
};
