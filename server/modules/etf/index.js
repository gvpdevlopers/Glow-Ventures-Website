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
//   POST   /threads/:id/assign      edit: give a conversation to one person (or nobody)
//   GET    /threads/:id/attachments/:messageId/:attachmentId   download one attachment
//   GET    /people                  who can be given a conversation
//   GET    /templates  POST  PUT /templates/:id  DELETE         saved replies (edit to change)
//   GET    /settings   PUT /settings                            reply and follow-up times (manage to change)
//   GET    /report?days             reply times, by mailbox and by person
//   GET    /summary, /notifications for the hub home and the bell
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
const MAX_FILES = 10;
const MAX_FILE_BYTES = 10 * 1024 * 1024; // all attachments together; Gmail's own limit is 25 MB
const BLOCKED_FILES = /\.(exe|bat|cmd|com|scr|msi|js|jse|vbs|vbe|ps1|jar|lnk|cpl|hta|wsf)$/i;
const DEFAULT_SETTINGS = Object.freeze({ replyHours: 24, followUpDays: 3 });
const NOTIFY_DAYS = 7;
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
  awaitingClient: Boolean(thread.awaitingClient), waitingSince: thread.waitingSince || null,
  assignee: thread.assignee ? { id: thread.assignee.id, name: thread.assignee.name } : null,
});
const personOf = (user) => ({ id: String(user._id), name: user.name || user.username || "" });
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * store: { mailboxes() } giving the etf_mailboxes collection.
 * google(): { configured, clientEmail, clientId, gmail: { profile(email) } } or { configured: false, problem }.
 */
function createEtfRouter({ store, google, sync, levelOf, listPeople = async () => [], logActivity = async () => {}, now = () => new Date() }) {
  const router = express.Router();
  const sent = new Map(); // person id -> times they sent in the last hour
  // Replies and new emails can carry attachments; everything else stays small.
  const small = express.json({ limit: "100kb" });
  const large = express.json({ limit: "15mb" });
  router.use((req, res, next) => ((req.method === "POST" && /^\/(send|threads\/[^/]+\/reply)$/.test(req.path)) ? large : small)(req, res, next), rejectUnsafeKeys);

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
    const [mailboxes, threads, settings] = await Promise.all([store.mailboxes(), store.threads(), settingsOf()]);
    const [boxes, counts] = await Promise.all([
      mailboxes.find({}, { projection: { email: 1, status: 1, syncedAt: 1, syncError: 1 } }).toArray(),
      countViews(threads, req, settings),
    ]);
    const synced = boxes.map((box) => box.syncedAt).filter(Boolean).sort((a, b) => a - b);
    res.json({
      configured: Boolean(setup.configured), problem: setup.configured ? "" : setup.problem || "",
      mailboxes: boxes.filter((box) => box.status === "connected").map((box) => ({ id: String(box._id), email: box.email })),
      ...counts, settings, oldestSyncAt: synced[0] || null, syncing: Boolean(sync?.isRunning()),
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

  // ---- Settings and views ----

  async function settingsOf() {
    const saved = await (await store.meta()).findOne({ _id: "settings" });
    return { replyHours: saved?.replyHours ?? DEFAULT_SETTINGS.replyHours, followUpDays: saved?.followUpDays ?? DEFAULT_SETTINGS.followUpDays };
  }
  /** The filter behind each view of the Replies list. */
  function viewFilter(view, req, settings) {
    const at = now();
    if (view === "all") return {};
    if (view === "overdue") return { needsReply: true, waitingSince: { $lt: new Date(at - settings.replyHours * 3600000) } };
    if (view === "follow_up") {
      return { awaitingClient: true, lastMessageAt: { $lt: new Date(at - settings.followUpDays * 86400000) },
        $or: [{ handledAt: null }, { $expr: { $lt: ["$handledAt", "$lastMessageAt"] } }] };
    }
    if (view === "mine") return { "assignee.id": String(req.user._id) };
    return { needsReply: true };
  }
  const countViews = async (threads, req, settings) => {
    const [needsReply, overdue, followUp, mine] = await Promise.all(["needs_reply", "overdue", "follow_up", "mine"]
      .map((view) => threads.countDocuments({ ...viewFilter(view, req, settings), ...(view === "mine" ? { needsReply: true } : {}) })));
    return { needsReply, overdue, followUp, mine };
  };

  router.get("/settings", wrap(async (req, res) => { res.json({ settings: await settingsOf() }); }));
  router.put("/settings", wrap(async (req, res) => {
    needManage(req);
    const replyHours = Number(req.body?.replyHours);
    const followUpDays = Number(req.body?.followUpDays);
    if (!Number.isInteger(replyHours) || replyHours < 1 || replyHours > 168) throw new EtfError(400, "Reply time must be 1 to 168 hours.");
    if (!Number.isInteger(followUpDays) || followUpDays < 1 || followUpDays > 30) throw new EtfError(400, "Follow-up time must be 1 to 30 days.");
    await (await store.meta()).updateOne({ _id: "settings" }, { $set: { replyHours, followUpDays, updatedAt: now(), updatedBy: personOf(req.user) } }, { upsert: true });
    await logActivity(req, { action: "etf.settings_changed", module: "etf", details: { replyHours, followUpDays } });
    res.json({ settings: { replyHours, followUpDays } });
  }));

  // ---- Replies, threads, sending ----

  router.get("/threads", wrap(async (req, res) => {
    const threads = await store.threads();
    const settings = await settingsOf();
    const view = String(req.query.view || "needs_reply");
    const filter = { ...viewFilter(view, req, settings) };
    if (req.query.mailbox) filter.mailboxId = byId(String(req.query.mailbox));
    const q = String(req.query.q || "").trim().slice(0, 100);
    const and = [];
    if (q) {
      const pattern = new RegExp(escapeRegex(q), "i");
      and.push({ $or: [{ subject: pattern }, { snippet: pattern }, { "lastFrom.email": pattern }, { "lastFrom.name": pattern }, { "client.email": pattern }, { "client.name": pattern }, { mailbox: pattern }] });
    }
    if (filter.$or) { and.push({ $or: filter.$or }); delete filter.$or; }
    if (and.length) filter.$and = and;
    const before = req.query.before ? new Date(String(req.query.before)) : null;
    if (before && !Number.isNaN(before.getTime())) {
      const limit = filter.lastMessageAt?.$lt;
      filter.lastMessageAt = { $lt: limit && limit < before ? limit : before };
    }
    const rows = await threads.find(filter).sort({ lastMessageAt: -1 }).limit(PAGE + 1).toArray();
    const late = now() - settings.replyHours * 3600000;
    res.json({
      threads: rows.slice(0, PAGE).map((thread) => ({ ...threadView(thread), overdue: Boolean(thread.needsReply && thread.waitingSince && thread.waitingSince < late) })),
      more: rows.length > PAGE,
    });
  }));

  const loadThread = async (id) => {
    const threads = await store.threads();
    const thread = await threads.findOne({ _id: byId(id) });
    if (!thread) throw new EtfError(404, "This conversation is no longer in ETF. It may have been deleted in Gmail.");
    const box = await (await store.mailboxes()).findOne({ _id: thread.mailboxId });
    if (!box) throw new EtfError(404, "This conversation's mailbox was removed from ETF.");
    return { threads, thread, box };
  };
  const googleFailure = (error, gone) => {
    if ((error?.response?.status || error?.code) === 404) return new EtfError(404, gone);
    return new EtfError(502, explainGoogleError(error));
  };

  router.get("/threads/:id", wrap(async (req, res) => {
    const { thread, box } = await loadThread(req.params.id);
    const gmail = gmailOrFail();
    let full;
    try { full = await gmail.getThread(box.email, thread.threadId, "full"); } catch (error) {
      throw googleFailure(error, "Gmail no longer has this conversation. It may have been deleted.");
    }
    const messages = (full.messages || []).filter((message) => !(message.labelIds || []).includes("DRAFT")).map((message) => ({
      id: message.id, from: M.parseAddress(M.header(message, "From")), to: M.parseAddressList(M.header(message, "To")),
      cc: M.parseAddressList(M.header(message, "Cc")), date: new Date(Number(message.internalDate) || 0),
      sentByUs: (message.labelIds || []).includes("SENT"), ...M.messageBody(message),
    }));
    res.json({ thread: threadView(thread), messages, canReply: ["edit", "manage"].includes(levelOf(req.user)) });
  }));

  router.get("/threads/:id/attachments/:messageId/:attachmentId", wrap(async (req, res) => {
    const { box } = await loadThread(req.params.id);
    const gmail = gmailOrFail();
    let data;
    try { data = await gmail.getAttachment(box.email, req.params.messageId, req.params.attachmentId); } catch (error) {
      throw googleFailure(error, "Gmail no longer has this attachment.");
    }
    const name = String(req.query.name || "attachment").replace(/[^\w .()+-]/g, "_").slice(0, 150) || "attachment";
    // Always a download, never shown in the hub's own pages, whatever the file says it is.
    res.set({ "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename="${name}"`, "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" });
    res.send(Buffer.from(String(data.data || ""), "base64url"));
  }));

  router.post("/threads/:id/done", wrap(async (req, res) => {
    needEdit(req);
    const { threads, thread } = await loadThread(req.params.id);
    const done = req.body?.done !== false;
    const at = now();
    const update = done
      ? { handledAt: at, handledBy: personOf(req.user), needsReply: false, waitingSince: null }
      : { handledAt: null, handledBy: null, needsReply: Boolean(thread.fromClient), waitingSince: thread.fromClient ? thread.lastMessageAt : null };
    if (done && thread.waitingSince) {
      await (await store.events()).insertOne({ type: "done", mailboxId: thread.mailboxId, mailbox: thread.mailbox, threadId: thread.threadId, subject: thread.subject,
        client: thread.client?.email || "", at, clientAt: thread.waitingSince, minutes: Math.max(0, Math.round((at - thread.waitingSince) / 60000)), by: personOf(req.user) });
    }
    await threads.updateOne({ _id: thread._id }, { $set: update });
    res.json({ thread: threadView({ ...thread, ...update }) });
  }));

  router.get("/people", wrap(async (req, res) => {
    const people = (await listPeople()).filter((person) => ["edit", "manage"].includes(levelOf(person)));
    res.json({ people: people.map((person) => personOf(person)).sort((a, b) => a.name.localeCompare(b.name)) });
  }));

  router.post("/threads/:id/assign", wrap(async (req, res) => {
    needEdit(req);
    const { threads, thread } = await loadThread(req.params.id);
    let assignee = null;
    if (req.body?.userId) {
      const person = (await listPeople()).find((entry) => String(entry._id) === String(req.body.userId));
      if (!person || !["edit", "manage"].includes(levelOf(person))) throw new EtfError(400, "This person can't reply in ETF. Give them Can edit first.");
      assignee = { ...personOf(person), at: now(), by: personOf(req.user) };
    }
    await threads.updateOne({ _id: thread._id }, { $set: { assignee } });
    if (assignee) await logActivity(req, { action: "etf.assigned", module: "etf", details: { mailbox: thread.mailbox, subject: thread.subject, to: assignee.name } });
    res.json({ thread: threadView({ ...thread, assignee }) });
  }));

  /** Attachments from the browser: [{ name, type, data (base64) }]. */
  const readFiles = (list) => {
    if (list === undefined || list === null) return [];
    if (!Array.isArray(list)) throw new EtfError(400, "The attachments could not be read. Attach them again.");
    if (list.length > MAX_FILES) throw new EtfError(400, `Attach at most ${MAX_FILES} files.`);
    let total = 0;
    return list.map((file) => {
      const name = String(file?.name || "").trim().slice(0, 200);
      if (!name) throw new EtfError(400, "An attachment has no name. Attach it again.");
      if (BLOCKED_FILES.test(name)) throw new EtfError(400, `${name} can't be sent: Gmail blocks programs and scripts.`);
      const data = Buffer.from(String(file?.data || ""), "base64");
      if (!data.length) throw new EtfError(400, `${name} is empty.`);
      total += data.length;
      if (total > MAX_FILE_BYTES) throw new EtfError(413, "Attachments can add up to 10 MB. For bigger files, share a Drive link.");
      return { name, type: String(file?.type || "").slice(0, 100), data };
    });
  };

  router.post("/threads/:id/reply", wrap(async (req, res) => {
    needEdit(req);
    const text = cleanText(req.body?.text);
    const attachments = readFiles(req.body?.attachments);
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
      from: { email: box.email }, to, cc, subject: M.replySubject(M.header(messages[0], "Subject")), text, attachments,
      inReplyTo: messageId, references: [M.header(target, "References"), messageId].filter(Boolean).join(" "),
    });
    try { await gmail.send(box.email, { raw, threadId: thread.threadId }); } catch (error) { throw sendError(error); }
    // The next sync sees our message and times the reply for Reports, crediting this person.
    await threads.updateOne({ _id: thread._id }, { $set: { needsReply: false, replyBy: personOf(req.user) } });
    await sync?.refreshOne(box, thread.threadId).catch(() => {});
    await logActivity(req, { action: "etf.replied", module: "etf", details: { mailbox: box.email, to: to.map((address) => address.email), subject: thread.subject, files: attachments.length } });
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
    const attachments = readFiles(req.body?.attachments);
    const gmail = gmailOrFail();
    rateCheck(req);
    let result;
    try { result = await gmail.send(box.email, { raw: M.buildRaw({ from: { email: box.email }, to, cc, subject, text, attachments }) }); } catch (error) { throw sendError(error); }
    if (result?.threadId) await sync?.refreshOne(box, result.threadId).catch(() => {});
    await logActivity(req, { action: "etf.sent", module: "etf", details: { mailbox: box.email, to: to.map((address) => address.email), subject, files: attachments.length } });
    res.status(201).json({ sent: true, threadId: result?.threadId || null });
  }));

  // ---- Saved replies ----

  const templateView = (item) => ({ id: String(item._id), name: item.name, subject: item.subject || "", text: item.text, updatedBy: item.updatedBy?.name || "", updatedAt: item.updatedAt });
  const cleanTemplate = (body) => {
    const name = String(body?.name || "").trim().slice(0, 80);
    if (!name) throw new EtfError(400, "Give the saved reply a name.");
    const text = String(body?.text || "").trim();
    if (!text) throw new EtfError(400, "Write the saved reply's text.");
    if (text.length > 10000) throw new EtfError(400, "A saved reply can be up to 10,000 characters.");
    return { name, subject: String(body?.subject || "").trim().slice(0, 300), text };
  };
  router.get("/templates", wrap(async (req, res) => {
    const items = await (await store.templates()).find({}).sort({ name: 1 }).limit(200).toArray();
    res.json({ templates: items.map(templateView) });
  }));
  router.post("/templates", wrap(async (req, res) => {
    needEdit(req);
    const item = { _id: new ObjectId(), ...cleanTemplate(req.body), createdBy: personOf(req.user), updatedBy: personOf(req.user), updatedAt: now() };
    await (await store.templates()).insertOne(item);
    res.status(201).json({ template: templateView(item) });
  }));
  router.put("/templates/:id", wrap(async (req, res) => {
    needEdit(req);
    const changes = { ...cleanTemplate(req.body), updatedBy: personOf(req.user), updatedAt: now() };
    const item = await (await store.templates()).findOneAndUpdate({ _id: byId(req.params.id) }, { $set: changes }, { returnDocument: "after" });
    if (!item) throw new EtfError(404, "This saved reply was deleted.");
    res.json({ template: templateView(item) });
  }));
  router.delete("/templates/:id", wrap(async (req, res) => {
    needEdit(req);
    const item = await (await store.templates()).findOneAndDelete({ _id: byId(req.params.id) });
    if (!item) throw new EtfError(404, "This saved reply was already deleted.");
    res.json({ removed: item.name });
  }));

  // ---- Reports ----

  const median = (values) => {
    if (!values.length) return null;
    const sorted = [...values].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
  };
  router.get("/report", wrap(async (req, res) => {
    const days = [7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 7;
    const settings = await settingsOf();
    const since = new Date(now() - days * 86400000);
    const [events, threads] = await Promise.all([store.events(), store.threads()]);
    const list = await events.find({ at: { $gte: since } }).limit(20000).toArray();
    const target = settings.replyHours * 60;
    const answers = list.filter((event) => event.type === "replied" || event.type === "done");
    const replied = list.filter((event) => event.type === "replied");
    const sum = (rows) => {
      const minutes = rows.filter((event) => event.type === "replied").map((event) => event.minutes);
      return { replied: minutes.length, medianMinutes: median(minutes), onTime: minutes.filter((value) => value <= target).length };
    };
    const group = (keyOf) => {
      const map = new Map();
      for (const event of list) { const key = keyOf(event); if (key) map.set(key, [...(map.get(key) || []), event]); }
      return map;
    };
    const waiting = await threads.aggregate([{ $match: { needsReply: true } }, { $group: { _id: "$mailbox", n: { $sum: 1 } } }]).toArray();
    const waitingBy = new Map(waiting.map((row) => [row._id, row.n]));
    const byMailbox = [...group((event) => event.mailbox)].map(([mailbox, rows]) => ({
      mailbox, received: rows.filter((event) => event.type === "received").length, done: rows.filter((event) => event.type === "done").length,
      waiting: waitingBy.get(mailbox) || 0, ...sum(rows),
    }));
    for (const [mailbox, n] of waitingBy) if (!byMailbox.some((row) => row.mailbox === mailbox)) byMailbox.push({ mailbox, received: 0, done: 0, waiting: n, replied: 0, medianMinutes: null, onTime: 0 });
    byMailbox.sort((a, b) => b.received - a.received || a.mailbox.localeCompare(b.mailbox));
    const byPerson = [...group((event) => (event.type === "received" ? null : event.by?.name || "In Gmail"))].map(([name, rows]) => ({
      name, done: rows.filter((event) => event.type === "done").length, ...sum(rows),
    })).sort((a, b) => (b.replied + b.done) - (a.replied + a.done));
    const counts = await countViews(threads, req, settings);
    res.json({
      days, settings,
      totals: { received: list.filter((event) => event.type === "received").length, replied: replied.length, done: answers.length - replied.length,
        medianMinutes: median(replied.map((event) => event.minutes)), onTime: replied.filter((event) => event.minutes <= target).length,
        waiting: counts.needsReply, overdue: counts.overdue, followUp: counts.followUp },
      byMailbox, byPerson,
    });
  }));

  // ---- Home and bell ----

  router.get("/summary", wrap(async (req, res) => {
    const threads = await store.threads();
    const settings = await settingsOf();
    const counts = await countViews(threads, req, settings);
    const mineList = await threads.find({ "assignee.id": String(req.user._id), needsReply: true }).sort({ waitingSince: 1 }).limit(3).toArray();
    res.set("Cache-Control", "no-store").json({ summary: { ...counts, replyHours: settings.replyHours,
      mineList: mineList.map((thread) => ({ id: String(thread._id), subject: thread.subject, client: thread.client?.name || thread.client?.email || "", mailbox: thread.mailbox, since: thread.waitingSince })),
      canReply: ["edit", "manage"].includes(levelOf(req.user)) } });
  }));

  router.get("/notifications", wrap(async (req, res) => {
    const threads = await store.threads();
    const self = String(req.user._id);
    const since = new Date(now() - NOTIFY_DAYS * 86400000);
    const settings = await settingsOf();
    const [given, replied, overdue] = await Promise.all([
      threads.find({ "assignee.id": self, "assignee.at": { $gte: since }, "assignee.by.id": { $ne: self } }).limit(20).toArray(),
      threads.find({ "assignee.id": self, needsReply: true, lastMessageAt: { $gte: since } }).limit(20).toArray(),
      ["edit", "manage"].includes(levelOf(req.user)) ? threads.countDocuments(viewFilter("overdue", req, settings)) : 0,
    ]);
    const items = [];
    for (const thread of given) items.push({ id: `etf-assigned-${thread._id}-${new Date(thread.assignee.at).getTime()}`, module: "etf", kind: "task",
      title: `${thread.assignee.by?.name || "Someone"} gave you an email`, detail: `${thread.client?.name || thread.client?.email || thread.mailbox}: ${thread.subject}`, at: thread.assignee.at, to: `/m/etf/t/${thread._id}` });
    for (const thread of replied) items.push({ id: `etf-reply-${thread._id}-${new Date(thread.lastMessageAt).getTime()}`, module: "etf", kind: "message",
      title: `${thread.lastFrom?.name || thread.lastFrom?.email || "A client"} replied`, detail: thread.subject, at: thread.lastMessageAt, to: `/m/etf/t/${thread._id}` });
    if (overdue) {
      const day = new Date(now()).toISOString().slice(0, 10);
      items.push({ id: `etf-overdue-${day}-${overdue}`, module: "etf", kind: "report", title: `${overdue} client ${overdue === 1 ? "email has" : "emails have"} waited over ${settings.replyHours} h`,
        detail: "Open Replies to answer them.", at: now(), to: "/m/etf?view=overdue" });
    }
    res.set("Cache-Control", "no-store").json({ items });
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
