// Small input checks shared by the CTR controllers. Each reader returns the
// cleaned value, or throws an InputError that answerError() turns into a 400.
const mongoose = require("../db/mongoose");

const ACCOUNT_STATUSES = ["working", "suspicious", "not_working"];
const PLATFORMS = ["instagram", "reddit", "quora", "bhw"];
const PLATFORM_NAMES = { instagram: "Instagram", reddit: "Reddit", quora: "Quora", bhw: "BlackHatWorld" };

class InputError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

const isId = (value) => typeof value === "string" && mongoose.isValidObjectId(value) && /^[0-9a-f]{24}$/i.test(value);

/** A required (or optional) single-line text value, trimmed. */
function text(value, label, { max = 200, optional = false } = {}) {
  if (value == null || (typeof value === "string" && !value.trim())) {
    if (optional) return "";
    throw new InputError(`${label} is required.`);
  }
  if (typeof value !== "string" && typeof value !== "number") throw new InputError(`${label} must be text.`);
  const clean = String(value).trim();
  if (clean.length > max) throw new InputError(`${label} must be at most ${max} characters.`);
  return clean;
}

/** A password keeps its spaces; it only has to be present and not too long. */
function secret(value, label) {
  if (typeof value !== "string" && typeof value !== "number") throw new InputError(`${label} is required.`);
  const clean = String(value);
  if (!clean.trim()) throw new InputError(`${label} is required.`);
  if (clean.length > 200) throw new InputError(`${label} must be at most 200 characters.`);
  return clean;
}

/** An http(s) link without credentials in it. */
function httpUrl(value, label) {
  const clean = text(value, label, { max: 500 });
  let url;
  try { url = new URL(clean); } catch { throw new InputError(`${label} must be a full link starting with https://`); }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) throw new InputError(`${label} must be a full link starting with https://`);
  return url.href;
}

function accountStatus(value, label = "Status") {
  if (!ACCOUNT_STATUSES.includes(value)) throw new InputError(`${label} must be working, suspicious or not working.`);
  return value;
}

function platform(value) {
  const clean = String(value ?? "").trim().toLowerCase();
  if (!PLATFORMS.includes(clean)) throw new InputError("Choose Instagram, Reddit or Quora.");
  return clean;
}

/** A YYYY-MM-DD business date on or before `today` (defaults to today). */
function pastDay(value, today) {
  const day = value == null || value === "" ? today : value;
  if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(`${day}T00:00:00Z`)) || new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) !== day || day > today) {
    throw new InputError("Choose a valid date on or before today.");
  }
  return day;
}

/**
 * Answers a failed request: input problems are 400 (or their own status),
 * duplicates 409, anything else 500 with `fallback` (and a server log).
 */
function answerError(res, error, fallback) {
  if (error instanceof InputError) return res.status(error.status).json({ message: error.message });
  if (error?.name === "ValidationError") return res.status(400).json({ message: Object.values(error.errors || {})[0]?.message || "Check the details and try again." });
  if (error?.name === "CastError") return res.status(400).json({ message: "Check the details and try again." });
  if (error?.code === 11000) return res.status(409).json({ message: "This already exists. Refresh the list." });
  console.error(`CTR Monitor: ${fallback}:`, error?.message);
  return res.status(500).json({ message: fallback });
}

module.exports = { ACCOUNT_STATUSES, PLATFORMS, PLATFORM_NAMES, InputError, isId, text, secret, httpUrl, accountStatus, platform, pastDay, answerError };
