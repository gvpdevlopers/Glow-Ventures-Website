const crypto = require("crypto");
const { getClientOrigins } = require("./authSession");

// One-time links for setting a password. The admin copies the link and sends it;
// there is no email service yet. Only the SHA-256 hash is stored, so a database
// copy cannot be used to sign in.

const INVITE_DAYS = 7;
const MIN_PASSWORD_LENGTH = 8;

const hashInviteToken = (token) => crypto.createHash("sha256").update(String(token)).digest("hex");

const createInvite = () => {
  const token = crypto.randomBytes(32).toString("base64url");
  return {
    token,
    hash: hashInviteToken(token),
    expiresAt: new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000),
  };
};

/** The page people open to set their password, on the hub's own address. */
const inviteLink = (token) => {
  const base = String(process.env.HUB_APP_URL || getClientOrigins()[0] || "").replace(/\/+$/, "");
  return `${base}/accept-invite?token=${encodeURIComponent(token)}`;
};

/** A password nobody knows, for accounts that are waiting on their invite. */
const unusablePassword = () => crypto.randomBytes(48).toString("base64url");

const isWellFormedToken = (token) => typeof token === "string" && /^[A-Za-z0-9_-]{40,64}$/.test(token);

module.exports = { INVITE_DAYS, MIN_PASSWORD_LENGTH, hashInviteToken, createInvite, inviteLink, unusablePassword, isWellFormedToken };
