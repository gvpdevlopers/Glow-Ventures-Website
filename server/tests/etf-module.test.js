const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const net = require("node:net");
const { existsSync } = require("node:fs");
const { spawn } = require("node:child_process");
const express = require("express");
const mongoose = require("mongoose");
const requireModule = require("../middleware/requireModule");
const { getModule } = require("../modules/registry");
const { moduleLevel } = require("../utils/moduleAccess");
const { createEtfRouter, parseAddresses } = require("../modules/etf");
const { createMongoStore } = require("../modules/etf/store");
const { explainGoogleError, loadServiceAccount } = require("../modules/etf/google");
const { createSync } = require("../modules/etf/sync");
const M = require("../modules/etf/mail");

const executable = [process.env.SERVICE_ACCESS_TEST_MONGOD, "C:/Program Files/MongoDB/Server/8.0/bin/mongod.exe", "/usr/bin/mongod"].filter(Boolean).find(existsSync);
const person = (id, name, level) => ({ _id: id, name, role: "employee", isActive: true, modules: level ? [{ key: "etf", level }] : [] });
const manager = person("b00000000000000000000001", "Meera Manager", "manage");
const editor = person("b00000000000000000000002", "Esha Editor", "edit");
const viewer = person("b00000000000000000000003", "Vik Viewer", "view");
const outsider = person("b00000000000000000000004", "No ETF", null);

test("ETF is an active module with its own database", () => {
  assert.equal(getModule("etf").status, "active");
  assert.equal(getModule("etf").dbEnv, "MONGODB_URI_ETF");
  assert.equal(moduleLevel(manager, "etf"), "manage");
  assert.equal(moduleLevel(outsider, "etf"), null);
});

test("pasted addresses are split, lower-cased and de-duplicated", () => {
  assert.deepEqual(parseAddresses("A@One.com, b@one.com\n<c@two.in>; a@one.com nope"),
    { valid: ["a@one.com", "b@one.com", "c@two.in"], invalid: ["nope"] });
});

test("Google errors become steps a person can take", () => {
  assert.match(explainGoogleError({ response: { status: 401, data: { error: "unauthorized_client" } } }), /Domain-wide delegation/);
  assert.match(explainGoogleError({ response: { status: 400, data: { error: "invalid_grant" } } }), /doesn't know this address/);
  assert.match(explainGoogleError({ response: { status: 403, data: { error: { message: "Gmail API has not been used in project 1" } } } }), /Gmail API is turned off/);
  assert.match(explainGoogleError({ code: "ENOTFOUND" }), /couldn't reach Google/);
});

test("the service account key is read from the environment and checked", () => {
  assert.equal(loadServiceAccount({}), null);
  const key = { type: "service_account", client_email: "etf@p.iam.gserviceaccount.com", private_key: "k", client_id: "1" };
  assert.equal(loadServiceAccount({ ETF_SERVICE_ACCOUNT_JSON: JSON.stringify(key) }).client_email, key.client_email);
  assert.equal(loadServiceAccount({ ETF_SERVICE_ACCOUNT_JSON: Buffer.from(JSON.stringify(key)).toString("base64") }).client_id, "1");
  assert.throws(() => loadServiceAccount({ ETF_SERVICE_ACCOUNT_JSON: JSON.stringify({ type: "authorized_user" }) }), /not a service account/);
});

async function waitForMongod(child, port, logFile, timeoutMs = 60000) {
  const started = Date.now();
  const accepts = () => new Promise((resolve) => {
    const socket = net.connect(port, "127.0.0.1", () => { socket.end(); resolve(true); });
    socket.on("error", () => resolve(false));
  });
  while (Date.now() - started < timeoutMs) {
    if (child.exitCode !== null) break;
    if (await accepts()) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  const log = await fs.readFile(logFile, "utf8").catch(() => "");
  const errors = log.split("\n").filter((line) => /"s":"[EF]"/.test(line)).slice(-3).join("\n");
  throw new Error(`The test MongoDB didn't start (${child.exitCode === null ? `not listening after ${timeoutMs} ms` : `exited with ${child.exitCode}`}).${errors ? `\n${errors}` : ""}`);
}

async function startMongo(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "etf-test-"));
  const listener = net.createServer().listen(0, "127.0.0.1");
  await new Promise((resolve) => listener.once("listening", resolve));
  const port = listener.address().port;
  await new Promise((resolve) => listener.close(resolve));
  const child = spawn(executable, ["--dbpath", directory, "--bind_ip", "127.0.0.1", "--port", String(port), "--quiet", "--logpath", path.join(directory, "mongod.log")], { windowsHide: true, stdio: "ignore" });
  t.after(async () => {
    child.kill();
    await new Promise((resolve) => { if (child.exitCode !== null) resolve(); else child.once("exit", resolve); });
    await fs.rm(directory, { recursive: true, force: true }).catch(() => {});
  });
  // mongod can take well over 10 seconds to start on Windows: wait for it rather than guess.
  await waitForMongod(child, port, path.join(directory, "mongod.log"));
  const connection = mongoose.createConnection(`mongodb://127.0.0.1:${port}/etf_test?directConnection=true`, { serverSelectionTimeoutMS: 20000 });
  await connection.asPromise();
  t.after(() => connection.close());
  return connection;
}

test("ETF API: add, test and remove mailboxes against a fake Gmail", { skip: executable ? false : "Local mongod unavailable", timeout: 180000 }, async (t) => {
  const connection = await startMongo(t);
  // The fake Gmail: one Workspace allowed the hub, the other hasn't yet.
  const fakeGmail = {
    calls: [],
    async profile(email) {
      this.calls.push(email);
      if (email.endsWith("@beta.in")) throw { response: { status: 401, data: { error: "unauthorized_client" } } };
      if (email.startsWith("ghost@")) throw { response: { status: 400, data: { error: "invalid_grant" } } };
      return { emailAddress: email, messagesTotal: 42, historyId: "1001" };
    },
  };
  let setup = { configured: false, problem: "Google isn't connected yet: the service account key is missing on the server." };
  const app = express();
  const logged = [];
  let user = null;
  app.use("/api/m/etf", (req, res, next) => { req.user = user; next(); }, requireModule("etf", "view"), createEtfRouter({
    store: createMongoStore(() => connection), google: () => setup, levelOf: (who) => moduleLevel(who, "etf"),
    logActivity: async (req, entry) => { logged.push({ actor: req.user.name, ...entry }); },
  }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/api/m/etf`;
  const call = async (who, method, url, body) => {
    user = who;
    const response = await fetch(`${base}${url}`, { method, headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
    return { status: response.status, body: await response.json() };
  };

  assert.equal((await call(outsider, "GET", "/mailboxes")).status, 403);
  let status = await call(viewer, "GET", "/status");
  assert.equal(status.body.configured, false);
  assert.equal(status.body.clientId, undefined, "only managers see the setup details");

  assert.equal((await call(editor, "POST", "/mailboxes", { addresses: "a@alpha.com" })).status, 403);
  assert.equal((await call(manager, "POST", "/mailboxes", { addresses: "not an address" })).status, 400);
  let added = await call(manager, "POST", "/mailboxes", { addresses: "Sales@Alpha.com, ghost@alpha.com\nhello@beta.in, sales@alpha.com" });
  assert.equal(added.status, 201);
  assert.deepEqual(added.body.added.map((box) => box.email).sort(), ["ghost@alpha.com", "hello@beta.in", "sales@alpha.com"]);
  added = await call(manager, "POST", "/mailboxes", { addresses: "sales@alpha.com" });
  assert.deepEqual(added.body.alreadyThere, ["sales@alpha.com"]);
  assert.equal(added.body.added.length, 0);

  const list = await call(viewer, "GET", "/mailboxes");
  assert.deepEqual(list.body.mailboxes.map((box) => `${box.domain}:${box.status}`), ["alpha.com:untested", "alpha.com:untested", "beta.in:untested"]);
  const sales = list.body.mailboxes.find((box) => box.email === "sales@alpha.com");
  assert.equal(sales.addedBy, "Meera Manager");

  // Without the key, tests say what is missing instead of failing vaguely.
  const early = await call(manager, "POST", `/mailboxes/${sales.id}/test`);
  assert.equal(early.status, 503);
  assert.match(early.body.message, /service account key/);

  setup = { configured: true, clientEmail: "etf@p.iam.gserviceaccount.com", clientId: "1234567890", gmail: fakeGmail };
  status = await call(manager, "GET", "/status");
  assert.equal(status.body.clientId, "1234567890");
  assert.equal(status.body.scopes.length, 3);

  const one = await call(manager, "POST", `/mailboxes/${sales.id}/test`);
  assert.equal(one.body.mailbox.status, "connected");
  assert.equal(one.body.mailbox.messagesTotal, 42);
  assert.ok(one.body.mailbox.lastCheckAt);
  assert.equal((await call(editor, "POST", `/mailboxes/${sales.id}/test`)).status, 403);

  const all = await call(manager, "POST", "/mailboxes/test-all");
  assert.equal(all.body.connected, 1);
  assert.equal(all.body.failed, 2);
  const byEmail = Object.fromEntries(all.body.mailboxes.map((box) => [box.email, box]));
  assert.match(byEmail["hello@beta.in"].lastError, /Domain-wide delegation/);
  assert.match(byEmail["ghost@alpha.com"].lastError, /doesn't know this address/);

  assert.equal((await call(manager, "DELETE", "/mailboxes/nope")).status, 404);
  const removed = await call(manager, "DELETE", `/mailboxes/${byEmail["ghost@alpha.com"].id}`);
  assert.equal(removed.body.removed, "ghost@alpha.com");
  assert.equal((await call(viewer, "GET", "/mailboxes")).body.mailboxes.length, 2);
  assert.deepEqual(logged.map((entry) => entry.action), ["etf.mailboxes_added", "etf.mailboxes_tested", "etf.mailbox_removed"]);
});

test("mail helpers: addresses, client threads, bodies and outgoing mail", () => {
  assert.deepEqual(M.parseAddress('"Rao, Asha" <Asha@Client.com>'), { name: "Rao, Asha", email: "asha@client.com" });
  assert.deepEqual(M.parseAddressList('"Rao, Asha" <asha@client.com>, b@x.in').map((a) => a.email), ["asha@client.com", "b@x.in"]);
  const ours = new Set(["alpha.com"]);
  const msg = (from, labels, at, extra = {}) => ({ id: `${at}`, labelIds: labels, internalDate: String(at), snippet: "Hi &amp; hello",
    payload: { headers: [{ name: "From", value: from }, { name: "Subject", value: "Quote" }] }, ...extra });
  const client = M.summarizeThread({ id: "t", messages: [msg("sales@alpha.com", ["SENT"], 1), msg("Asha <asha@client.com>", ["INBOX", "UNREAD"], 2)] }, ours);
  assert.equal(client.fromClient, true);
  assert.equal(client.snippet, "Hi & hello");
  assert.equal(client.client.email, "asha@client.com");
  assert.equal(M.summarizeThread({ id: "t", messages: [msg("asha@client.com", ["INBOX"], 1), msg("sales@alpha.com", ["SENT"], 2)] }, ours).fromClient, false);
  assert.equal(M.summarizeThread({ id: "t", messages: [msg("no-reply@shop.com", ["INBOX"], 1)] }, ours).fromClient, false);
  assert.equal(M.summarizeThread({ id: "t", messages: [msg("deals@shop.com", ["INBOX", "CATEGORY_PROMOTIONS"], 1)] }, ours).fromClient, false);
  assert.equal(M.summarizeThread({ id: "t", messages: [msg("x@y.com", ["SPAM"], 1)] }, ours), null);

  const html = { payload: { mimeType: "text/html", body: { data: Buffer.from("<p>Hello<br>there</p><script>alert(1)</script>").toString("base64url") } } };
  assert.equal(M.messageBody(html).text, "Hello\nthere");

  const raw = Buffer.from(M.buildRaw({ from: { email: "sales@alpha.com" }, to: [{ name: "", email: "a@b.com" }], subject: "Hi\r\nBcc: evil@x.com", text: "नमस्ते" }), "base64url").toString("utf8");
  assert.match(raw, /^Subject: Hi Bcc: evil@x.com$/m, "new lines in a header can't add a header");
  assert.doesNotMatch(raw, /^Bcc:/m);
  assert.equal(Buffer.from(raw.split("\r\n\r\n")[1], "base64").toString("utf8"), "नमस्ते");
});

test("ETF sync and replies: client threads, done, reply in thread, new email", { skip: executable ? false : "Local mongod unavailable", timeout: 180000 }, async (t) => {
  const connection = await startMongo(t);
  const store = createMongoStore(() => connection);
  const at = (minutes) => String(Date.parse("2027-01-02T05:00:00Z") + minutes * 60000);
  const message = (id, from, labels, minutes, extra = {}) => ({ id, labelIds: labels, internalDate: at(minutes), snippet: `snippet ${id}`,
    payload: { mimeType: "text/plain", body: { data: Buffer.from(`Body of ${id}`).toString("base64url") },
      headers: [{ name: "From", value: from }, { name: "To", value: "sales@alpha.com" }, { name: "Subject", value: `Subject ${id}` }, { name: "Message-ID", value: `<${id}@mail>` }] }, ...extra });
  const mail = {
    "sales@alpha.com": {
      t1: [message("m1", "Asha <asha@client.com>", ["INBOX", "UNREAD"], 1)],
      t2: [message("m2", "asha@client.com", ["INBOX"], 2), message("m3", "sales@alpha.com", ["SENT"], 3)],
      t3: [message("m4", "deals@shop.com", ["INBOX", "CATEGORY_PROMOTIONS"], 4)],
    },
  };
  const sent = [];
  let historyId = 10; const history = [];
  const gmail = {
    async profile(email) { return { emailAddress: email, messagesTotal: 3, historyId: String(historyId) }; },
    async listThreads(email) { return { threads: Object.keys(mail[email] || {}).map((id) => ({ id })) }; },
    async getThread(email, id) { const messages = mail[email]?.[id]; if (!messages) throw { response: { status: 404 } }; return { id, messages }; },
    async listHistory(email, { startHistoryId }) {
      return { history: history.filter((entry) => Number(entry.id) > Number(startHistoryId)), historyId: String(historyId) };
    },
    async send(email, { raw, threadId }) {
      sent.push({ email, threadId, text: Buffer.from(raw, "base64url").toString("utf8") });
      const id = threadId || "t9";
      const out = message(`s${sent.length}`, email, ["SENT"], 10 + sent.length);
      out.payload.headers.find((item) => item.name === "To").value = sent[sent.length - 1].text.match(/^To: (.*)$/m)[1];
      mail[email][id] = [...(mail[email][id] || []), out];
      return { id: `s${sent.length}`, threadId: id };
    },
  };
  const setup = { configured: true, gmail };
  const clock = { now: new Date("2027-01-02T06:00:00Z") };
  const sync = createSync({ store, google: () => setup, log: { warn() {} }, now: () => clock.now });
  gmail.getAttachment = async (email, messageId, id) => ({ data: Buffer.from(`file ${messageId}/${id}`).toString("base64url") });
  const app = express();
  const logged = [];
  let user = null;
  app.use("/api/m/etf", (req, res, next) => { req.user = user; next(); }, requireModule("etf", "view"), createEtfRouter({
    store, google: () => setup, sync, levelOf: (who) => moduleLevel(who, "etf"), now: () => clock.now,
    listPeople: async () => [manager, editor, viewer, outsider],
    logActivity: async (req, entry) => { logged.push(entry); },
  }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/api/m/etf`;
  const call = async (who, method, url, body) => {
    user = who;
    const response = await fetch(`${base}${url}`, { method, headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
    const type = response.headers.get("content-type") || "";
    return { status: response.status, body: type.includes("json") ? await response.json() : Buffer.from(await response.arrayBuffer()), headers: response.headers };
  };

  await call(manager, "POST", "/mailboxes", { addresses: "sales@alpha.com" });
  assert.equal((await call(editor, "POST", "/sync")).status, 403);
  const first = await call(manager, "POST", "/sync");
  assert.deepEqual([first.body.synced, first.body.failed], [1, 0]);

  let replies = await call(viewer, "GET", "/threads");
  assert.deepEqual(replies.body.threads.map((thread) => thread.subject), ["Subject m1"], "only the client thread waiting on us");
  assert.equal((await call(viewer, "GET", "/threads?view=all")).body.threads.length, 3);
  assert.equal((await call(viewer, "GET", "/threads?q=asha&view=all")).body.threads.length, 2);
  assert.equal((await call(viewer, "GET", "/status")).body.needsReply, 1);
  const waiting = replies.body.threads[0];
  assert.equal(waiting.client.name, "Asha");

  const opened = await call(viewer, "GET", `/threads/${waiting.id}`);
  assert.equal(opened.body.messages[0].text, "Body of m1");
  assert.equal(opened.body.canReply, false);

  assert.equal((await call(viewer, "POST", `/threads/${waiting.id}/reply`, { text: "Hi" })).status, 403);
  assert.equal((await call(editor, "POST", `/threads/${waiting.id}/reply`, { text: "  " })).status, 400);
  const reply = await call(editor, "POST", `/threads/${waiting.id}/reply`, { text: "Thanks Asha, on it." });
  assert.equal(reply.status, 200);
  assert.deepEqual(reply.body.to, ["asha@client.com"]);
  assert.equal(sent[0].threadId, "t1");
  assert.match(sent[0].text, /^In-Reply-To: <m1@mail>$/m);
  assert.match(sent[0].text, /^Subject: Re: Subject m1$/m);
  assert.equal((await call(viewer, "GET", "/threads")).body.threads.length, 0, "answered threads leave the list");

  // A new client message in a thread we had answered brings it back.
  mail["sales@alpha.com"].t2.push(message("m5", "asha@client.com", ["INBOX", "UNREAD"], 20));
  history.push({ id: 11, messagesAdded: [{ message: { id: "m5", threadId: "t2" } }] });
  historyId = 11;
  await call(manager, "POST", "/sync");
  replies = await call(viewer, "GET", "/threads");
  assert.deepEqual(replies.body.threads.map((thread) => thread.subject), ["Subject m2"]);

  const done = await call(editor, "POST", `/threads/${replies.body.threads[0].id}/done`, {});
  assert.equal(done.body.thread.handledBy, "Esha Editor");
  assert.equal((await call(viewer, "GET", "/threads")).body.threads.length, 0);
  await call(editor, "POST", `/threads/${replies.body.threads[0].id}/done`, { done: false });
  assert.equal((await call(viewer, "GET", "/threads")).body.threads.length, 1);

  const boxId = (await call(viewer, "GET", "/status")).body.mailboxes[0].id;
  const many = Array.from({ length: 11 }, (_, index) => `p${index}@x.com`).join(",");
  assert.equal((await call(editor, "POST", "/send", { mailboxId: boxId, to: many, subject: "Hi", text: "x" })).status, 400);
  assert.equal((await call(editor, "POST", "/send", { mailboxId: boxId, to: "new@client.com", subject: "", text: "x" })).status, 400);
  const fresh = await call(editor, "POST", "/send", { mailboxId: boxId, to: "new@client.com", cc: "boss@alpha.com", subject: "Proposal", text: "Please find the proposal." });
  assert.equal(fresh.status, 201);
  assert.match(sent[1].text, /^To: new@client.com$/m);
  assert.match(sent[1].text, /^Cc: boss@alpha.com$/m);
  assert.deepEqual(logged.filter((entry) => ["etf.replied", "etf.sent"].includes(entry.action)).map((entry) => entry.action), ["etf.replied", "etf.sent"]);

  // ---- follow-ups, overdue, assigning, saved replies, attachments, reports, bell ----
  // t9 is the new email to new@client.com: we wrote last. After the follow-up days it shows under Follow up.
  assert.equal((await call(viewer, "GET", "/threads?view=follow_up")).body.threads.length, 0);
  clock.now = new Date(Date.parse("2027-01-02T06:00:00Z") + 4 * 86400000);
  const followUps = (await call(viewer, "GET", "/threads?view=follow_up")).body.threads;
  assert.ok(followUps.some((thread) => thread.subject === "Subject s2"), "the new email waits on the client");
  assert.ok(followUps.some((thread) => thread.subject === "Subject m1"), "our reply to Asha waits on her too");
  // t2 has waited on us for days: it is overdue.
  const overdue = (await call(viewer, "GET", "/threads?view=overdue")).body.threads;
  assert.deepEqual(overdue.map((thread) => thread.subject), ["Subject m2"]);
  assert.equal(overdue[0].overdue, true);

  assert.equal((await call(editor, "PUT", "/settings", { replyHours: 4, followUpDays: 2 })).status, 403);
  assert.equal((await call(manager, "PUT", "/settings", { replyHours: 0, followUpDays: 2 })).status, 400);
  assert.deepEqual((await call(manager, "PUT", "/settings", { replyHours: 4, followUpDays: 2 })).body.settings, { replyHours: 4, followUpDays: 2 });

  const people = (await call(viewer, "GET", "/people")).body.people.map((person) => person.name);
  assert.deepEqual(people, ["Esha Editor", "Meera Manager"], "only people who can reply");
  assert.equal((await call(manager, "POST", `/threads/${overdue[0].id}/assign`, { userId: viewer._id })).status, 400);
  const given = await call(manager, "POST", `/threads/${overdue[0].id}/assign`, { userId: editor._id });
  assert.equal(given.body.thread.assignee.name, "Esha Editor");
  assert.deepEqual((await call(editor, "GET", "/threads?view=mine")).body.threads.map((thread) => thread.subject), ["Subject m2"]);
  const bell = (await call(editor, "GET", "/notifications")).body.items;
  assert.ok(bell.some((item) => item.title === "Meera Manager gave you an email"));
  assert.ok(bell.some((item) => /waited over 4 h/.test(item.title)));
  const home = (await call(editor, "GET", "/summary")).body.summary;
  assert.equal(home.mine, 1);
  assert.equal(home.mineList[0].subject, "Subject m2");

  assert.equal((await call(viewer, "POST", "/templates", { name: "Thanks", text: "Hi {client_first_name}" })).status, 403);
  const saved = await call(editor, "POST", "/templates", { name: "Thanks", subject: "", text: "Hi {client_first_name}, thanks!" });
  assert.equal(saved.status, 201);
  await call(editor, "PUT", `/templates/${saved.body.template.id}`, { name: "Thanks", text: "Hi {client_first_name}, thank you!" });
  assert.equal((await call(viewer, "GET", "/templates")).body.templates[0].text, "Hi {client_first_name}, thank you!");
  assert.equal((await call(editor, "DELETE", `/templates/${saved.body.template.id}`)).status, 200);

  // Attachments go out as multipart mail; programs are refused; downloads are never shown inline.
  const file = { name: "quote.pdf", type: "application/pdf", data: Buffer.from("%PDF-1.4 test").toString("base64") };
  assert.equal((await call(editor, "POST", `/threads/${overdue[0].id}/reply`, { text: "See attached", attachments: [{ ...file, name: "run.exe" }] })).status, 400);
  const withFile = await call(editor, "POST", `/threads/${overdue[0].id}/reply`, { text: "See attached", attachments: [file] });
  assert.equal(withFile.status, 200);
  const last = sent[sent.length - 1].text;
  assert.match(last, /Content-Type: multipart\/mixed/);
  assert.match(last, /Content-Disposition: attachment; filename="quote.pdf"/);
  assert.ok(last.includes(Buffer.from("%PDF-1.4 test").toString("base64")));
  const download = await call(viewer, "GET", `/threads/${overdue[0].id}/attachments/m5/a1?name=<x>.html`);
  assert.equal(download.headers.get("content-type"), "application/octet-stream");
  assert.match(download.headers.get("content-disposition"), /^attachment; filename="_x_.html"$/);
  assert.equal(download.body.toString(), "file m5/a1");

  const report = (await call(viewer, "GET", "/report?days=7")).body;
  assert.equal(report.totals.received, 2, "m1 and m5: t2 first ended with our message");
  assert.equal(report.totals.done, 1, "t2 was marked done once");
  assert.equal(report.totals.replied, 2, "both replies from the hub, timed");
  const esha = report.byPerson.find((row) => row.name === "Esha Editor");
  assert.equal(esha.replied, 2);
  assert.equal(report.byMailbox[0].mailbox, "sales@alpha.com");
  assert.equal(report.totals.waiting, 0);
});
