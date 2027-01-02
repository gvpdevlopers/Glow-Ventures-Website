const express = require("express");
const { rejectUnsafeKeys } = require("../../middleware/security");
const { EtfError, ObjectId } = require("./store");
const { SCOPES, explainGoogleError } = require("./google");

// ETF (Email Task Force) for Glow Hub. Mounted at /api/m/etf behind `protect` and
// requireModule("etf", "view"). Step 1: the list of team mailboxes and their connection.
//
//   GET    /status                  is Google set up; for managers, the client ID and scopes to allow
//   GET    /mailboxes               every mailbox, with its last connection check
//   POST   /mailboxes               manage: add addresses (pasted, one or many)
//   POST   /mailboxes/test-all      manage: check every mailbox
//   POST   /mailboxes/:id/test      manage: check one mailbox
//   DELETE /mailboxes/:id           manage: remove a mailbox from the hub (nothing in Gmail changes)

const MAX_MAILBOXES = 200;
const TEST_CONCURRENCY = 4;
const EMAIL = /^[a-z0-9._%+'-]+@([a-z0-9-]+\.)+[a-z]{2,}$/;

const handleError = (error, req, res, _next) => {
  if (error instanceof EtfError) return res.status(error.status).json({ ...error.extra, message: error.message });
  if (error?.type === "entity.too.large") return res.status(413).json({ message: "This is too long to save." });
  if (error?.type === "entity.parse.failed") return res.status(400).json({ message: "This could not be read. Reload and try again." });
  console.error("ETF:", error?.message || error);
  return res.status(500).json({ message: "Something went wrong. Try again." });
};
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);

/** Splits pasted text into addresses: commas, spaces, semicolons or new lines. */
function parseAddresses(input) {
  const list = Array.isArray(input) ? input : String(input || "").split(/[\s,;]+/);
  const valid = []; const invalid = [];
  for (const raw of list) {
    const email = String(raw || "").trim().replace(/^<|>$/g, "").toLowerCase();
    if (!email) continue;
    if (EMAIL.test(email) && email.length <= 254) { if (!valid.includes(email)) valid.push(email); } else invalid.push(String(raw).trim().slice(0, 80));
  }
  return { valid, invalid };
}

const view = (box) => ({
  id: String(box._id), email: box.email, domain: box.domain, status: box.status,
  lastCheckAt: box.lastCheckAt || null, lastError: box.lastError || "", messagesTotal: box.messagesTotal ?? null,
  addedBy: box.addedBy?.name || "", addedAt: box.addedAt,
});

/**
 * store: { mailboxes() } giving the etf_mailboxes collection.
 * google(): { configured, clientEmail, clientId, gmail: { profile(email) } } or { configured: false, problem }.
 */
function createEtfRouter({ store, google, levelOf, logActivity = async () => {}, now = () => new Date() }) {
  const router = express.Router();
  router.use(express.json({ limit: "100kb" }), rejectUnsafeKeys);

  const needManage = (req) => {
    if (levelOf(req.user) !== "manage") throw new EtfError(403, "Only people who can manage ETF can change mailboxes.");
  };
  const gmailOrFail = () => {
    const setup = google();
    if (!setup.configured) throw new EtfError(503, setup.problem || "Google isn't connected yet: the service account key is missing on the server.");
    return setup.gmail;
  };
  const byId = (id) => {
    if (!ObjectId.isValid(id)) throw new EtfError(404, "This mailbox is no longer in ETF.");
    return new ObjectId(id);
  };

  async function check(collection, box, gmail) {
    let update;
    try {
      const profile = await gmail.profile(box.email);
      update = { status: "connected", lastCheckAt: now(), lastError: "", messagesTotal: profile.messagesTotal ?? null, historyId: profile.historyId ? String(profile.historyId) : box.historyId || null };
    } catch (error) {
      update = { status: "failed", lastCheckAt: now(), lastError: explainGoogleError(error) };
    }
    await collection.updateOne({ _id: box._id }, { $set: update });
    return { ...box, ...update };
  }

  router.get("/status", wrap(async (req, res) => {
    const setup = google();
    const manager = levelOf(req.user) === "manage";
    res.json({
      configured: Boolean(setup.configured), problem: setup.configured ? "" : setup.problem || "",
      ...(manager ? { clientEmail: setup.clientEmail || "", clientId: setup.clientId || "", scopes: SCOPES } : {}),
      level: levelOf(req.user),
    });
  }));

  router.get("/mailboxes", wrap(async (req, res) => {
    const collection = await store.mailboxes();
    const boxes = await collection.find({}).sort({ domain: 1, email: 1 }).limit(MAX_MAILBOXES).toArray();
    res.json({ mailboxes: boxes.map(view) });
  }));

  router.post("/mailboxes", wrap(async (req, res) => {
    needManage(req);
    const { valid, invalid } = parseAddresses(req.body?.addresses);
    if (!valid.length) throw new EtfError(400, invalid.length ? `These aren't email addresses: ${invalid.slice(0, 5).join(", ")}.` : "Paste at least one email address.");
    const collection = await store.mailboxes();
    const existing = new Set((await collection.find({ email: { $in: valid } }, { projection: { email: 1 } }).toArray()).map((box) => box.email));
    const fresh = valid.filter((email) => !existing.has(email));
    if ((await collection.countDocuments()) + fresh.length > MAX_MAILBOXES) throw new EtfError(400, `ETF holds up to ${MAX_MAILBOXES} mailboxes.`);
    const at = now();
    const docs = fresh.map((email) => ({ _id: new ObjectId(), email, domain: email.split("@")[1], status: "untested", lastCheckAt: null, lastError: "",
      messagesTotal: null, historyId: null, addedBy: { id: String(req.user._id), name: req.user.name || req.user.username || "" }, addedAt: at }));
    if (docs.length) {
      await collection.insertMany(docs, { ordered: false });
      await logActivity(req, { action: "etf.mailboxes_added", module: "etf", details: { count: docs.length, mailboxes: fresh.slice(0, 50) } });
    }
    res.status(docs.length ? 201 : 200).json({ added: docs.map(view), alreadyThere: [...existing], invalid });
  }));

  router.post("/mailboxes/test-all", wrap(async (req, res) => {
    needManage(req);
    const gmail = gmailOrFail();
    const collection = await store.mailboxes();
    const boxes = await collection.find({}).sort({ domain: 1, email: 1 }).limit(MAX_MAILBOXES).toArray();
    const results = new Array(boxes.length);
    let next = 0;
    const worker = async () => { while (next < boxes.length) { const index = next++; results[index] = await check(collection, boxes[index], gmail); } };
    await Promise.all(Array.from({ length: Math.min(TEST_CONCURRENCY, boxes.length) }, worker));
    const failed = results.filter((box) => box.status === "failed").length;
    await logActivity(req, { action: "etf.mailboxes_tested", module: "etf", details: { count: results.length, failed } });
    res.json({ mailboxes: results.map(view), connected: results.length - failed, failed });
  }));

  router.post("/mailboxes/:id/test", wrap(async (req, res) => {
    needManage(req);
    const gmail = gmailOrFail();
    const collection = await store.mailboxes();
    const box = await collection.findOne({ _id: byId(req.params.id) });
    if (!box) throw new EtfError(404, "This mailbox is no longer in ETF.");
    res.json({ mailbox: view(await check(collection, box, gmail)) });
  }));

  router.delete("/mailboxes/:id", wrap(async (req, res) => {
    needManage(req);
    const collection = await store.mailboxes();
    const box = await collection.findOneAndDelete({ _id: byId(req.params.id) });
    if (!box) throw new EtfError(404, "This mailbox is no longer in ETF.");
    await logActivity(req, { action: "etf.mailbox_removed", module: "etf", details: { mailbox: box.email } });
    res.json({ removed: box.email });
  }));

  router.use(handleError);
  return router;
}

module.exports = { createEtfRouter, parseAddresses };
