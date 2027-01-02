const express = require("express");
const { rejectUnsafeKeys } = require("../../middleware/security");
const { EtfError, ObjectId } = require("./store");
const { SCOPES, explainGoogleError } = require("./google");
const M = require("./mail");

// ETF (Email Task Force) for Glow Hub. Mounted at /api/m/etf behind `protect` and
// requireModule("etf", "view"). Can view reads, Can edit also replies and sends, Can manage
// also adds and removes mailboxes.
//
//   GET    /status                  is Google set up, last sync; for managers, the client ID and scopes to allow
//   GET    /threads                 the Replies list: view=needs_reply|all, mailbox, q, before
//   GET    /threads/:id             one thread, its messages read from Gmail now
//   POST   /threads/:id/done        edit: mark a client's thread answered (or not)
//   POST   /threads/:id/reply       edit: reply in the thread from its mailbox
//   POST   /send                    edit: a new email from one mailbox, to at most MAX_RECIPIENTS people
//   POST   /sync                    manage: check every mailbox for new mail now
//   GET    /mailboxes               every mailbox, with its last connection check
//   POST   /mailboxes               manage: add addresses (pasted, one or many)
//   POST   /mailboxes/test-all      manage: check every mailbox
//   POST   /mailboxes/:id/test      manage: check one mailbox
//   DELETE /mailboxes/:id           manage: remove a mailbox from the hub (nothing in Gmail changes)

const MAX_MAILBOXES = 200;
const TEST_CONCURRENCY = 4;
const PAGE = 50;
const MAX_RECIPIENTS = 10;
const SENDS_PER_HOUR = 40;
const MAX_TEXT = 50000;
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
  addedBy: box.addedBy?.name || "", addedAt: box.addedAt, syncedAt: box.syncedAt || null, syncError: box.syncError || "",
});
const threadView = (thread) => ({
  id: String(thread._id), mailboxId: String(thread.mailboxId), mailbox: thread.mailbox, subject: thread.subject, snippet: thread.snippet,
  lastMessageAt: thread.lastMessageAt, lastFrom: thread.lastFrom, client: thread.client, messageCount: thread.messageCount,
  unread: Boolean(thread.unread), fromClient: Boolean(thread.fromClient), needsReply: Boolean(thread.needsReply),
  handledAt: thread.handledAt || null, handledBy: thread.handledBy?.name || "",
});
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * store: { mailboxes() } giving the etf_mailboxes collection.
 * google(): { configured, clientEmail, clientId, gmail: { profile(email) } } or { configured: false, problem }.
 */
function createEtfRouter({ store, google, sync, levelOf, logActivity = async () => {}, now = () => new Date() }) {
  const router = express.Router();
  const sent = new Map(); // person id -> times they sent in the last hour
  router.use(express.json({ limit: "100kb" }), rejectUnsafeKeys);

  const needManage = (req) => {
    if (levelOf(req.user) !== "manage") throw new EtfError(403, "Only people who can manage ETF can change mailboxes.");
  };
  const gmailOrFail = () => {
    const setup = google();
    if (!setup.configured) throw new EtfError(503, setup.problem || "Google isn't connected yet: the service account key is missing on the server.");
    return setup.gmail;
  };
  const needEdit = (req) => {
    if (!["edit", "manage"].includes(levelOf(req.user))) throw new EtfError(403, "You can read ETF mail. Ask an admin for Can edit to reply and send.");
  };
  const rateCheck = (req) => {
    const key = String(req.user._id);
    const recent = (sent.get(key) || []).filter((at) => now() - at < 3600000);
    if (recent.length >= SENDS_PER_HOUR) throw new EtfError(429, `You've sent ${SENDS_PER_HOUR} emails in the last hour. Wait a little, then send again.`);
    recent.push(now()); sent.set(key, recent);
  };
  const cleanText = (value) => {
    const text = String(value ?? "").replace(/\r\n/g, "\n");
    if (!text.trim()) throw new EtfError(400, "Write the message first.");
    if (text.length > MAX_TEXT) throw new EtfError(400, "This message is too long to send from the hub.");
    return text;
  };
  const recipients = (value, label) => {
    const { valid, invalid } = parseAddresses(value);
    if (invalid.length) throw new EtfError(400, `${label}: these aren't email addresses: ${invalid.slice(0, 5).join(", ")}.`);
    return valid.map((email) => ({ name: "", email }));
  };
  const sendError = (error) => {
    if (error instanceof EtfError) return error;
    return new EtfError(502, `Gmail didn't send it. ${explainGoogleError(error)}`);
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
    const [mailboxes, threads] = await Promise.all([store.mailboxes(), store.threads()]);
    const [boxes, needsReply] = await Promise.all([
      mailboxes.find({}, { projection: { email: 1, status: 1, syncedAt: 1, syncError: 1 } }).toArray(),
      threads.countDocuments({ needsReply: true }),
    ]);
    const synced = boxes.map((box) => box.syncedAt).filter(Boolean).sort((a, b) => a - b);
    res.json({
      configured: Boolean(setup.configured), problem: setup.configured ? "" : setup.problem || "",
      mailboxes: boxes.filter((box) => box.status === "connected").map((box) => ({ id: String(box._id), email: box.email })),
      needsReply, oldestSyncAt: synced[0] || null, syncing: Boolean(sync?.isRunning()),
      syncProblems: boxes.filter((box) => box.syncError).length,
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
    await (await store.threads()).deleteMany({ mailboxId: box._id });
    await logActivity(req, { action: "etf.mailbox_removed", module: "etf", details: { mailbox: box.email } });
    res.json({ removed: box.email });
  }));

  // ---- Replies, threads, sending ----

  router.get("/threads", wrap(async (req, res) => {
    const threads = await store.threads();
    const filter = {};
    if (req.query.view !== "all") filter.needsReply = true;
    if (req.query.mailbox) filter.mailboxId = byId(String(req.query.mailbox));
    const q = String(req.query.q || "").trim().slice(0, 100);
    if (q) {
      const pattern = new RegExp(escapeRegex(q), "i");
      filter.$or = [{ subject: pattern }, { snippet: pattern }, { "lastFrom.email": pattern }, { "lastFrom.name": pattern }, { "client.email": pattern }, { "client.name": pattern }, { mailbox: pattern }];
    }
    const before = req.query.before ? new Date(String(req.query.before)) : null;
    if (before && !Number.isNaN(before.getTime())) filter.lastMessageAt = { $lt: before };
    const rows = await threads.find(filter).sort({ lastMessageAt: -1 }).limit(PAGE + 1).toArray();
    res.json({ threads: rows.slice(0, PAGE).map(threadView), more: rows.length > PAGE });
  }));

  const loadThread = async (id) => {
    const threads = await store.threads();
    const thread = await threads.findOne({ _id: byId(id) });
    if (!thread) throw new EtfError(404, "This conversation is no longer in ETF. It may have been deleted in Gmail.");
    const box = await (await store.mailboxes()).findOne({ _id: thread.mailboxId });
    if (!box) throw new EtfError(404, "This conversation's mailbox was removed from ETF.");
    return { threads, thread, box };
  };

  router.get("/threads/:id", wrap(async (req, res) => {
    const { thread, box } = await loadThread(req.params.id);
    const gmail = gmailOrFail();
    let full;
    try { full = await gmail.getThread(box.email, thread.threadId, "full"); } catch (error) {
      if ((error?.response?.status || error?.code) === 404) throw new EtfError(404, "Gmail no longer has this conversation. It may have been deleted.");
      throw new EtfError(502, explainGoogleError(error));
    }
    const messages = (full.messages || []).filter((message) => !(message.labelIds || []).includes("DRAFT")).map((message) => ({
      id: message.id, from: M.parseAddress(M.header(message, "From")), to: M.parseAddressList(M.header(message, "To")),
      cc: M.parseAddressList(M.header(message, "Cc")), date: new Date(Number(message.internalDate) || 0),
      sentByUs: (message.labelIds || []).includes("SENT"), ...M.messageBody(message),
    }));
    res.json({ thread: threadView(thread), messages, canReply: ["edit", "manage"].includes(levelOf(req.user)) });
  }));

  router.post("/threads/:id/done", wrap(async (req, res) => {
    needEdit(req);
    const { threads, thread } = await loadThread(req.params.id);
    const done = req.body?.done !== false;
    const update = done
      ? { handledAt: now(), handledBy: { id: String(req.user._id), name: req.user.name || req.user.username || "" }, needsReply: false }
      : { handledAt: null, handledBy: null, needsReply: Boolean(thread.fromClient) };
    await threads.updateOne({ _id: thread._id }, { $set: update });
    res.json({ thread: threadView({ ...thread, ...update }) });
  }));

  router.post("/threads/:id/reply", wrap(async (req, res) => {
    needEdit(req);
    const text = cleanText(req.body?.text);
    const { threads, thread, box } = await loadThread(req.params.id);
    const gmail = gmailOrFail();
    let meta;
    try { meta = await gmail.getThread(box.email, thread.threadId, "metadata"); } catch (error) { throw sendError(error); }
    const messages = (meta.messages || []).filter((message) => !(message.labelIds || []).includes("DRAFT"));
    // Reply to the last message someone else sent; if only we have written, follow up to the same people.
    const target = [...messages].reverse().find((message) => M.parseAddress(M.header(message, "From")).email !== box.email) || messages[messages.length - 1];
    if (!target) throw new EtfError(409, "This conversation has no message to reply to.");
    const theirs = M.parseAddress(M.header(target, "From")).email !== box.email;
    let to = theirs ? M.parseAddressList(M.header(target, "Reply-To") || M.header(target, "From")) : M.parseAddressList(M.header(target, "To"));
    let cc = req.body?.replyAll ? [...M.parseAddressList(M.header(target, "To")), ...M.parseAddressList(M.header(target, "Cc"))] : [];
    const seen = new Set([box.email]);
    const unique = (list) => list.filter((address) => (seen.has(address.email) ? false : (seen.add(address.email), true)));
    to = unique(to); cc = unique(cc);
    if (!to.length) throw new EtfError(409, "There is no one to reply to in this conversation.");
    if (to.length + cc.length > MAX_RECIPIENTS) cc = cc.slice(0, Math.max(0, MAX_RECIPIENTS - to.length));
    rateCheck(req);
    const messageId = M.header(target, "Message-ID");
    const raw = M.buildRaw({
      from: { email: box.email }, to, cc, subject: M.replySubject(M.header(messages[0], "Subject")), text,
      inReplyTo: messageId, references: [M.header(target, "References"), messageId].filter(Boolean).join(" "),
    });
    try { await gmail.send(box.email, { raw, threadId: thread.threadId }); } catch (error) { throw sendError(error); }
    const handled = { handledAt: now(), handledBy: { id: String(req.user._id), name: req.user.name || req.user.username || "" }, needsReply: false };
    await threads.updateOne({ _id: thread._id }, { $set: handled });
    await sync?.refreshOne(box, thread.threadId).catch(() => {});
    await logActivity(req, { action: "etf.replied", module: "etf", details: { mailbox: box.email, to: to.map((address) => address.email), subject: thread.subject } });
    res.json({ sent: true, to: to.map((address) => address.email), cc: cc.map((address) => address.email) });
  }));

  router.post("/send", wrap(async (req, res) => {
    needEdit(req);
    const mailboxes = await store.mailboxes();
    const box = await mailboxes.findOne({ _id: byId(String(req.body?.mailboxId || "")) });
    if (!box) throw new EtfError(400, "Choose the mailbox to send from.");
    if (box.status !== "connected") throw new EtfError(409, `${box.email} isn't connected. Test it under Email accounts first.`);
    const to = recipients(req.body?.to, "To");
    const cc = recipients(req.body?.cc, "Cc");
    if (!to.length) throw new EtfError(400, "Add who this goes to.");
    if (to.length + cc.length > MAX_RECIPIENTS) throw new EtfError(400, `Send to at most ${MAX_RECIPIENTS} people at once. ETF doesn't send bulk email.`);
    const subject = String(req.body?.subject || "").trim().slice(0, 300);
    if (!subject) throw new EtfError(400, "Add a subject.");
    const text = cleanText(req.body?.text);
    const gmail = gmailOrFail();
    rateCheck(req);
    let result;
    try { result = await gmail.send(box.email, { raw: M.buildRaw({ from: { email: box.email }, to, cc, subject, text }) }); } catch (error) { throw sendError(error); }
    if (result?.threadId) await sync?.refreshOne(box, result.threadId).catch(() => {});
    await logActivity(req, { action: "etf.sent", module: "etf", details: { mailbox: box.email, to: to.map((address) => address.email), subject } });
    res.status(201).json({ sent: true, threadId: result?.threadId || null });
  }));

  router.post("/sync", wrap(async (req, res) => {
    needManage(req);
    gmailOrFail();
    if (!sync) throw new EtfError(503, "Mail checking isn't running on this server.");
    res.json(await sync.syncAll());
  }));

  router.use(handleError);
  return router;
}

module.exports = { createEtfRouter, parseAddresses };
