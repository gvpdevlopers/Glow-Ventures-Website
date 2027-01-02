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
