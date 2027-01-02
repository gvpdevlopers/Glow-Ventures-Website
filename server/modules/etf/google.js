const fs = require("node:fs");

// Gmail for ETF through one Google service account with domain-wide delegation: each
// Workspace's admin allows the account's client ID once, and the hub then acts as any
// mailbox in that Workspace. No per-mailbox sign-in and no stored refresh tokens.
// The key comes from the server's private settings only, never from the repository:
//   ETF_SERVICE_ACCOUNT_FILE  path to the JSON key file, or
//   ETF_SERVICE_ACCOUNT_JSON  the key itself, as JSON or base64.

const SCOPES = Object.freeze([
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/gmail.modify",
]);
const API = "https://gmail.googleapis.com/gmail/v1/users/me";

/** The service account key, or null when none is set. Throws only on a key that can't be read. */
function loadServiceAccount(env = process.env) {
  let text = null;
  if (env.ETF_SERVICE_ACCOUNT_FILE) text = fs.readFileSync(env.ETF_SERVICE_ACCOUNT_FILE, "utf8");
  else if (env.ETF_SERVICE_ACCOUNT_JSON) {
    const raw = env.ETF_SERVICE_ACCOUNT_JSON.trim();
    text = raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
  }
  if (!text) return null;
  const key = JSON.parse(text);
  if (key.type !== "service_account" || !key.client_email || !key.private_key) {
    throw new Error("The ETF key is not a service account key. Download a JSON key for the service account.");
  }
  return key;
}

/** Turns a Google error into one line a person can act on. */
function explainGoogleError(error) {
  const status = error?.response?.status || error?.code;
  const body = error?.response?.data || {};
  const code = body.error?.status || body.error || "";
  const text = `${body.error_description || body.error?.message || error?.message || ""}`;
  if (code === "unauthorized_client" || /unauthorized_client/i.test(text)) {
    return "This Workspace hasn't allowed the hub yet. In its Admin console, add the client ID under Domain-wide delegation with the three Gmail scopes.";
  }
  if (code === "invalid_grant" || /invalid_grant|Invalid email or User ID/i.test(text)) {
    return "Google doesn't know this address as a mailbox in a connected Workspace. Check the spelling, and that the user exists and has Gmail.";
  }
  if (/has not been used|is disabled|accessNotConfigured|SERVICE_DISABLED/i.test(text)) {
    return "The Gmail API is turned off in the Google Cloud project. Turn it on under APIs & Services, then test again.";
  }
  if (/Mail service not enabled|failedPrecondition/i.test(text)) return "Gmail is turned off for this user in the Workspace.";
  if (status === 429 || /rate limit|quota/i.test(text)) return "Google is limiting requests right now. Test again in a minute.";
  if (status === 401 || status === 403) return "Google refused access to this mailbox. Check the scopes allowed for the client ID.";
  if (/ENOTFOUND|ETIMEDOUT|ECONNRESET|EAI_AGAIN/i.test(`${error?.code} ${text}`)) return "The server couldn't reach Google. Test again shortly.";
  return "Google didn't answer as expected. Test again, and if it keeps failing, check the setup steps.";
}

const query = (params = {}) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    for (const item of [].concat(value)) if (item !== undefined && item !== null && item !== "") search.append(key, String(item));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
};

/**
 * A Gmail client per mailbox, built on the service account key. Every method takes the
 * mailbox address first; the fake Gmail in the tests has the same shape.
 */
function createGmail(key) {
  const { google } = require("googleapis");
  const clients = new Map();
  const authFor = (email) => {
    if (!clients.has(email)) {
      clients.set(email, new google.auth.JWT({ email: key.client_email, key: key.private_key, scopes: [...SCOPES], subject: email }));
    }
    return clients.get(email);
  };
  const call = async (email, path, { params, method = "GET", data } = {}) => (await authFor(email)
    .request({ url: `${API}${path}${query(params)}`, method, data, timeout: 20000 })).data;
  const METADATA = ["From", "To", "Cc", "Reply-To", "Subject", "Date", "Message-ID", "References"];
  return {
    async profile(email) {
      const data = await call(email, "/profile");
      return { emailAddress: data.emailAddress, messagesTotal: data.messagesTotal, historyId: data.historyId };
    },
    listThreads: (email, { q, maxResults = 100, pageToken } = {}) => call(email, "/threads", { params: { q, maxResults, pageToken } }),
    /** format: "metadata" (headers only) or "full" (with bodies). */
    getThread: (email, id, format = "metadata") => call(email, `/threads/${encodeURIComponent(id)}`,
      { params: format === "metadata" ? { format, metadataHeaders: METADATA } : { format } }),
    listHistory: (email, { startHistoryId, pageToken }) => call(email, "/history",
      { params: { startHistoryId, pageToken, historyTypes: ["messageAdded", "labelAdded", "labelRemoved"], maxResults: 500 } }),
    getAttachment: (email, messageId, id) => call(email, `/messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(id)}`),
    send: (email, { raw, threadId }) => call(email, "/messages/send", { method: "POST", data: threadId ? { raw, threadId } : { raw } }),
    modifyThread: (email, id, { addLabelIds = [], removeLabelIds = [] }) => call(email, `/threads/${encodeURIComponent(id)}/modify`,
      { method: "POST", data: { addLabelIds, removeLabelIds } }),
  };
}

module.exports = { SCOPES, loadServiceAccount, explainGoogleError, createGmail };
