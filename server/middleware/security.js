// Request hardening shared by the core API and every module router.

// Headers for API responses. Pages get their own headers from the web server.
const securityHeaders = (req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  });
  if (req.secure) res.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  // API answers carry account data: never let a shared cache or the browser keep them.
  if (!res.get("Cache-Control")) res.set("Cache-Control", "no-store");
  next();
};

// Keys that change how MongoDB or JavaScript reads an object. No form in the
// app sends them, so a body containing one is refused instead of cleaned.
const UNSAFE_KEY = /^\$|^(__proto__|constructor|prototype)$/;
const MAX_DEPTH = 32;

const findUnsafeKey = (value, depth = 0) => {
  if (!value || typeof value !== "object") return null;
  if (depth > MAX_DEPTH) return "(too deeply nested)";
  for (const key of Object.keys(value)) {
    if (UNSAFE_KEY.test(key)) return key;
    const nested = findUnsafeKey(value[key], depth + 1);
    if (nested) return nested;
  }
  return null;
};

const rejectUnsafeKeys = (req, res, next) => {
  const key = findUnsafeKey(req.body) || findUnsafeKey(req.query);
  if (key) {
    return res.status(400).json({ success: false, error: "Request contains a field that is not allowed.", message: "Request contains a field that is not allowed." });
  }
  next();
};

const apiNotFound = (req, res) => res.status(404).json({ success: false, message: "Not found." });

// Last handler: always JSON, never a stack trace.
// eslint-disable-next-line no-unused-vars
const errorHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error?.type === "entity.parse.failed") return res.status(400).json({ success: false, message: "Invalid JSON." });
  if (error?.type === "entity.too.large") return res.status(413).json({ success: false, message: "Request is too large." });
  if (error?.message === "Origin is not allowed by CORS.") return res.status(403).json({ success: false, message: "Origin is not allowed." });
  const status = Number(error?.status || error?.statusCode);
  if (status >= 400 && status < 500) return res.status(status).json({ success: false, message: "Request could not be processed." });
  console.error("Unhandled API error:", error);
  return res.status(500).json({ success: false, message: "Server error. Please try again." });
};

module.exports = { securityHeaders, rejectUnsafeKeys, findUnsafeKey, apiNotFound, errorHandler };
