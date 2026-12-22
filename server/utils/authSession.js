const AUTH_COOKIE_NAME = "content_dashboard_session";
const AUTH_SESSION_MAX_AGE = 15 * 24 * 60 * 60 * 1000;

const getClientOrigins = () =>
  String(process.env.CLIENT_URL || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)
    .map((value) => new URL(value).origin);

// The local dev server (client/scripts/dev-api-plugin.mjs) starts the API with
// GLOW_DEV_LOCAL_ORIGINS=1 so pages on any localhost port may use it. Never in production.
const LOCAL_ORIGIN = /^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\]):\d+$/;
const isAllowedOrigin = (origin) => {
  if (!origin) return false;
  if (getClientOrigins().includes(origin)) return true;
  return process.env.GLOW_DEV_LOCAL_ORIGINS === "1" && process.env.NODE_ENV !== "production" && LOCAL_ORIGIN.test(origin);
};

const getAuthCookieOptions = () => {
  const configuredSameSite = String(
    process.env.AUTH_COOKIE_SAME_SITE || "lax",
  ).toLowerCase();
  const sameSite = ["strict", "lax", "none"].includes(configuredSameSite)
    ? configuredSameSite
    : "lax";

  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" || sameSite === "none",
    sameSite,
    path: "/",
    maxAge: AUTH_SESSION_MAX_AGE,
  };
};

module.exports = {
  AUTH_COOKIE_NAME,
  AUTH_SESSION_MAX_AGE,
  getAuthCookieOptions,
  getClientOrigins,
  isAllowedOrigin,
};
