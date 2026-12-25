// Start-up checks, the health answer and a clean shutdown for the API process.
// None of this changes what the API does while it runs.

const mongoose = require("mongoose");

const MIN_SECRET_LENGTH = 32;

/**
 * Reads the server's settings and says what is wrong before anyone signs in.
 * errors: the API cannot work safely without these, so a production start stops.
 * warnings: the API runs, but something is weaker or offline.
 * Only setting names are reported, never their values.
 */
function checkSettings(env = process.env) {
  const errors = [];
  const warnings = [];
  const production = env.NODE_ENV === "production";

  if (!env.MONGODB_URI_CORE && !env.MONGO_URI) errors.push("No core database: set MONGODB_URI_CORE.");

  const secret = String(env.JWT_SECRET || "");
  if (!secret) errors.push("JWT_SECRET is not set, so nobody can sign in.");
  else if (secret.length < MIN_SECRET_LENGTH) {
    warnings.push(`JWT_SECRET is shorter than ${MIN_SECRET_LENGTH} characters; use a long random value.`);
  }

  const origins = String(env.CLIENT_URL || "").split(",").map((value) => value.trim()).filter(Boolean);
  if (!origins.length) warnings.push("CLIENT_URL is not set, so browsers on the website cannot reach the API.");
  for (const origin of origins) {
    let url = null;
    try { url = new URL(origin); } catch { errors.push(`CLIENT_URL has an entry that is not a web address: "${origin}".`); continue; }
    if (url.protocol === "https:" && !production) {
      warnings.push(`CLIENT_URL uses https (${url.host}) but NODE_ENV is not "production", so sign-in cookies are not marked secure.`);
    }
  }

  if (production && env.GLOW_DEV_LOCAL_ORIGINS === "1") warnings.push("GLOW_DEV_LOCAL_ORIGINS is on; it is ignored in production, remove it.");

  if (env.RAZORPAY_KEY_ID && !env.RAZORPAY_KEY_SECRET) warnings.push("RAZORPAY_KEY_ID is set without RAZORPAY_KEY_SECRET; online payments will fail.");
  if (env.RAZORPAY_KEY_ID && !env.RAZORPAY_WEBHOOK_SECRET) {
    warnings.push("RAZORPAY_WEBHOOK_SECRET is not set; payments whose browser callback is lost are not recovered automatically.");
  }

  if (env.MONGODB_URI_CTR && !env.CTR_ENCRYPTION_KEY) warnings.push("MONGODB_URI_CTR is set without CTR_ENCRYPTION_KEY; CTR Monitor stays offline.");

  return { errors, warnings };
}

/** Prints the result of checkSettings. Returns false when a production start must stop. */
function reportSettings(env = process.env, log = console) {
  const { errors, warnings } = checkSettings(env);
  for (const warning of warnings) log.warn(`Settings: ${warning}`);
  for (const error of errors) log.error(`Settings: ${error}`);
  return !(errors.length && env.NODE_ENV === "production");
}

const STATES = ["disconnected", "connected", "connecting", "disconnecting"];

/**
 * GET /api/health. Uptime monitors read the status code: 200 while the core
 * database is connected, 503 otherwise. Nothing about settings or data is shown.
 */
const health = (connection = mongoose.connection) => (req, res) => {
  const database = STATES[connection.readyState] || "unknown";
  const ok = database === "connected";
  res.status(ok ? 200 : 503).json({
    success: ok,
    message: ok ? "Content Dashboard API is running" : "The API is running but cannot reach its database.",
    database,
    uptimeSeconds: Math.round(process.uptime()),
  });
};

/**
 * On SIGTERM or SIGINT (a deploy or restart), stop taking new requests, let the
 * ones in progress finish, then close every database connection. If that takes
 * longer than `timeoutMs`, exit anyway so the restart is never blocked.
 */
function closeGracefully(server, { timeoutMs = 10000, log = console, exit = (code) => process.exit(code) } = {}) {
  let closing = false;
  const shutdown = (signal) => {
    if (closing) return;
    closing = true;
    log.log(`${signal} received: finishing open requests, then stopping.`);
    const timer = setTimeout(() => { log.warn("Shutdown took too long; stopping now."); exit(1); }, timeoutMs);
    timer.unref?.();
    server.close(async () => {
      try {
        await Promise.allSettled(mongoose.connections.map((connection) => connection.close()));
        log.log("Stopped cleanly.");
        exit(0);
      } catch {
        exit(1);
      }
    });
    // Idle keep-alive connections would otherwise hold server.close open until they time out.
    server.closeIdleConnections?.();
  };
  process.once("SIGTERM", () => shutdown("SIGTERM"));
  process.once("SIGINT", () => shutdown("SIGINT"));
  return shutdown;
}


module.exports = { checkSettings, reportSettings, health, closeGracefully, MIN_SECRET_LENGTH };
