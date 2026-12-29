// Platform passwords (Reddit, Quora, Instagram, BHW logins the team shares) are
// stored encrypted with AES-256-GCM. CTR_ENCRYPTION_KEY holds the key: 32 bytes
// as 64 hex characters or base64. Without it the module stays offline.
//
// Stored form: "enc:v1:<iv>:<tag>:<ciphertext>" (base64 parts). Values written
// before encryption (plain text) still read back as they are, and the import
// script encrypts them on the way in.
const crypto = require("crypto");

const PREFIX = "enc:v1:";
let key = null;
// Shared database (CTR_SHARED_DB=true): the old CTR app reads the same
// passwords and cannot decrypt them, so new values are stored as typed.
let plainStorage = false;
const setPlainStorage = (value) => { plainStorage = Boolean(value); };
const storesPlain = () => plainStorage;

function parseKey(value) {
  const text = String(value || "").trim();
  if (!text) return null;
  const bytes = /^[0-9a-fA-F]{64}$/.test(text) ? Buffer.from(text, "hex") : Buffer.from(text, "base64");
  if (bytes.length !== 32) throw new Error("CTR_ENCRYPTION_KEY must be 32 bytes: 64 hex characters or base64.");
  return bytes;
}

/** Sets the key from a string; returns false when none is given. Throws on a malformed key. */
function setEncryptionKey(value) {
  key = parseKey(value);
  return Boolean(key);
}

const hasEncryptionKey = () => Boolean(key);
const isEncrypted = (value) => typeof value === "string" && value.startsWith(PREFIX);

function encryptSecret(value, withKey = key) {
  if (value == null || value === "" || isEncrypted(value)) return value;
  if (!withKey) throw new Error("CTR_ENCRYPTION_KEY is not set; refusing to store a platform password.");
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", withKey, iv);
  const data = Buffer.concat([cipher.update(String(value), "utf8"), cipher.final()]);
  return `${PREFIX}${iv.toString("base64")}:${cipher.getAuthTag().toString("base64")}:${data.toString("base64")}`;
}

function decryptSecret(value, withKey = key) {
  if (!isEncrypted(value)) return value;
  if (!withKey) return "";
  const [iv, tag, data] = value.slice(PREFIX.length).split(":");
  try {
    const decipher = crypto.createDecipheriv("aes-256-gcm", withKey, Buffer.from(iv, "base64"));
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
  } catch {
    // Wrong key or damaged value: never show ciphertext as if it were the password.
    return "";
  }
}

const decryptAll = (fields) => (doc) => {
  if (!doc || typeof doc !== "object") return;
  for (const field of fields) if (isEncrypted(doc[field])) doc[field] = decryptSecret(doc[field]);
};

/**
 * Mongoose plugin: the named string fields are encrypted when set (on save,
 * create and update queries) and read back in plain text, including from
 * .lean() queries and in JSON responses.
 */
function secretFields(schema, { fields }) {
  for (const field of fields) {
    schema.path(field).set((value) => (plainStorage ? value : encryptSecret(value)));
    schema.path(field).get((value) => decryptSecret(value));
  }
  // Getters in JSON so API responses carry the readable value. id: false keeps
  // the response shape the CTR screens expect (no extra "id" field).
  schema.set("toJSON", { ...(schema.get("toJSON") || {}), getters: true, id: false });
  schema.set("toObject", { ...(schema.get("toObject") || {}), getters: true, id: false });
  schema.set("id", false);
  const decrypt = decryptAll(fields);
  schema.post(["find", "findOne", "findOneAndUpdate", "findOneAndDelete"], function decryptLean(result) {
    if (!this._mongooseOptions?.lean || !result) return;
    (Array.isArray(result) ? result : [result]).forEach(decrypt);
  });
}

module.exports = { PREFIX, setPlainStorage, storesPlain, setEncryptionKey, hasEncryptionKey, isEncrypted, encryptSecret, decryptSecret, secretFields, parseKey };
