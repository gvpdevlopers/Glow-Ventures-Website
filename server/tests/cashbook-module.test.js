const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const requireModule = require("../middleware/requireModule");
const { getModule } = require("../modules/registry");
const { createCashbookRouter } = require("../modules/cashbook");
const { createMemoryStore } = require("../modules/cashbook/store");
const { planWrite } = require("../modules/cashbook/rules");

const person = (id, name, level, extra = {}) => ({ _id: id, name, role: "employee", modules: level ? [{ key: "cashbook", level }] : [], ...extra });
const boss = person("b1", "Rajesh Mehta", "manage", { username: "rajesh" });
const asha = person("a1", "Asha Rao", "edit", { username: "asha" });
const vikram = person("v1", "Vikram Shah", "edit");
const viewer = person("w1", "Meera Iyer", "view");
const contentOnly = person("c1", "Content Only", null, { modules: [{ key: "content", level: "edit" }] });
const people = [boss, asha, vikram, viewer, contentOnly];

// Builds the chain server.js mounts, with a fake signed-in person instead of `protect`.
const buildApp = async (user, store = createMemoryStore()) => {
  const app = express();
  app.use("/api/m/cashbook", (req, res, next) => { req.user = user; next(); }, requireModule("cashbook"),
    createCashbookRouter({ store, listPeople: async () => people }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}/api/m/cashbook`;
  const get = (path) => fetch(base + path);
  const write = (body) => fetch(`${base}/write`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return { base, get, write, store, close: () => new Promise((resolve) => { server.closeAllConnections?.(); server.close(resolve); }) };
};

const me = (user) => ({ username: user._id, name: user.name, role: user.modules[0]?.level === "manage" ? "admin" : "staff" });

test("Cash Book is an active module with its own database setting", () => {
  const cashbook = getModule("cashbook");
  assert.equal(cashbook.status, "active");
  assert.equal(cashbook.dbEnv, "MONGODB_URI_CASHBOOK");
  assert.equal(cashbook.paths.staff, "/m/cashbook");
});

test("team members' new entries are theirs; only the Boss erases", () => {
  const plan = planWrite(me(asha), { c: "txns", op: "add", data: { type: "out", amount: 120, date: "2026-12-01", holder: "Someone Else", createdBy: "x", deleted: true, status: "rejected" } });
  assert.equal(plan.c, "txns");
  assert.equal(plan.doc.holder, "Asha Rao");
  assert.equal(plan.doc.createdBy, "a1");
  assert.equal(plan.doc.deleted, undefined);
  assert.equal(plan.doc.status, undefined);
  assert.throws(() => planWrite(me(asha), { c: "txns", op: "delete", id: "t1" }), /Only the Boss can erase/);
  assert.deepEqual(planWrite(me(boss), { c: "txns", op: "delete", id: "t1" }), { c: "txns", id: "t1", remove: true });
});

test("team members change only their own entries and cannot restore or reassign", () => {
  const mine = { type: "out", amount: 50, date: "2026-12-01", holder: "Asha Rao", createdBy: "a1" };
  const updated = planWrite(me(asha), { c: "txns", op: "update", id: "t1", data: { amount: 60, holder: "Vikram Shah", createdBy: "v1" } }, mine);
  assert.equal(updated.doc.amount, 60);
  assert.equal(updated.doc.holder, "Asha Rao");
  assert.equal(updated.doc.createdBy, "a1");
  assert.throws(() => planWrite(me(vikram), { c: "txns", op: "update", id: "t1", data: { amount: 1 } }, mine), /only change your own/);
  assert.throws(() => planWrite(me(asha), { c: "txns", op: "update", id: "t1", data: { deleted: false } }, { ...mine, deleted: true }), /restore/);
  assert.throws(() => planWrite(me(asha), { c: "txns", op: "update", id: "t1", data: { amount: 1 } }, null), /no longer exists/);
});

test("people, passwords and the Boss are managed in Admin → People; titles stay here", () => {
  const current = { username: "a1", role: "staff", title: "" };
  for (const op of ["add", "set", "delete"]) {
    assert.throws(() => planWrite(me(boss), { c: "accounts", op, id: "a1", data: { username: "a1", password: "secret1" } }, current), /Admin → People/);
  }
  assert.throws(() => planWrite(me(boss), { c: "accounts", op: "update", id: "a1", data: { password: "secret12" } }, current), /Admin → People/);
  assert.throws(() => planWrite(me(boss), { c: "accounts", op: "update", id: "a1", data: { role: "admin" } }, current), /can manage Cash Book/);
  assert.throws(() => planWrite(me(asha), { c: "accounts", op: "update", id: "a1", data: { title: "HR" } }, current), /Only the Boss/);
  assert.deepEqual(planWrite(me(boss), { c: "accounts", op: "update", id: "a1", data: { role: "staff", title: "Project Manager" } }, current),
    { c: "profiles", id: "a1", doc: { title: "Project Manager" } });
});

test("chat: messages carry the sender; only the sender or the Boss deletes", () => {
  const plan = planWrite(me(asha), { c: "chat", op: "add", data: { text: "  Cash sent  ", from: "b1" } });
  assert.equal(plan.doc.from, "a1");
  assert.equal(plan.doc.text, "Cash sent");
  assert.throws(() => planWrite(me(asha), { c: "chat", op: "add", data: { text: " " } }), /Empty/);
  assert.throws(() => planWrite(me(vikram), { c: "chat", op: "delete", id: "m1" }, plan.doc), /your own/);
  assert.equal(planWrite(me(boss), { c: "chat", op: "delete", id: "m1" }, plan.doc).remove, true);
  assert.throws(() => planWrite(me(asha), { c: "chat", op: "update", id: "m1", data: { text: "x" } }, plan.doc), /can't be edited/);
});

test("bad collections, actions and ids are refused", () => {
  assert.throws(() => planWrite(me(boss), { c: "sessions", op: "add" }), /Unknown collection/);
  assert.throws(() => planWrite(me(boss), { c: "txns", op: "drop" }), /Unknown action/);
  assert.throws(() => planWrite(me(boss), { c: "txns", op: "update", id: "../x" }), /Bad id/);
});

test("people without Cash Book are refused; view reads but cannot write", async () => {
  const outsider = await buildApp(contentOnly);
  try {
    assert.equal((await outsider.get("/me")).status, 403);
  } finally { await outsider.close(); }

  const reader = await buildApp(viewer);
  try {
    const body = await (await reader.get("/me")).json();
    assert.equal(body.account.readOnly, true);
    assert.equal(body.account.role, "staff");
    const refused = await reader.write({ c: "txns", op: "add", data: { type: "out", amount: 5 } });
    assert.equal(refused.status, 403);
  } finally { await reader.close(); }
});

test("the Boss is whoever has manage; accounts never include secrets or people without access", async () => {
  const app = await buildApp(boss);
  try {
    assert.deepEqual((await (await app.get("/me")).json()).account, {
      username: "b1", login: "rajesh", name: "Rajesh Mehta", role: "admin", title: "", readOnly: false, hash: "-", salt: "-",
    });
    // The stream sends every collection on connect.
    const controller = new AbortController();
    const stream = await fetch(`${app.base}/stream`, { signal: controller.signal });
    assert.equal(stream.headers.get("content-type"), "text/event-stream");
    const reader = stream.body.getReader();
    let text = "";
    while ((text.match(/^data: /gm) || []).length < 3) text += new TextDecoder().decode((await reader.read()).value);
    controller.abort();
    const messages = text.split("\n\n").filter((chunk) => chunk.startsWith("data: ")).map((chunk) => JSON.parse(chunk.slice(6)));
    const accounts = messages.find((message) => message.c === "accounts").docs;
    assert.deepEqual(Object.keys(accounts).sort(), ["a1", "b1", "v1", "w1"]);
    assert.equal(accounts.a1.login, "asha");
    assert.ok(Object.values(accounts).every((account) => account.hash === "-" && !("password" in account)));
  } finally { await app.close(); }
});

test("entries are saved through the API and a team member cannot edit someone else's", async () => {
  const store = createMemoryStore();
  const bossApp = await buildApp(boss, store);
  const ashaApp = await buildApp(asha, store);
  const vikramApp = await buildApp(vikram, store);
  try {
    const added = await ashaApp.write({ c: "txns", op: "add", data: { type: "out", amount: 300, category: "Stationery", date: "2026-12-19" } });
    assert.equal(added.status, 200);
    const { id } = await added.json();
    assert.equal(store.data.txns[id].holder, "Asha Rao");
    assert.equal(store.data.txns[id].createdBy, "a1");

    const other = await vikramApp.write({ c: "txns", op: "update", id, data: { amount: 1 } });
    assert.equal(other.status, 403);
    assert.match((await other.json()).error, /only change your own/);

    const title = await bossApp.write({ c: "accounts", op: "update", id: "a1", data: { role: "staff", title: "HR" } });
    assert.equal(title.status, 200);
    assert.deepEqual(store.data.profiles.a1, { title: "HR" });

    const notJson = await fetch(`${bossApp.base}/write`, { method: "POST", headers: { "content-type": "text/plain" }, body: "{}" });
    assert.equal(notJson.status, 415);
  } finally {
    await Promise.all([bossApp.close(), ashaApp.close(), vikramApp.close()]);
  }
});

test("live updates go only to people who still have Cash Book access", async () => {
  let current = [boss, asha];
  const app = express();
  const users = { b1: boss, a1: asha };
  app.use("/api/m/cashbook", (req, res, next) => { req.user = users[req.get("x-user")]; next(); }, requireModule("cashbook"),
    createCashbookRouter({ store: createMemoryStore(), listPeople: async () => current }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}/api/m/cashbook`;
  const open = async (id) => {
    const stream = await fetch(`${base}/stream`, { headers: { "x-user": id } });
    const reader = stream.body.getReader();
    let text = "";
    let ended = false;
    const pump = (async () => { for (;;) { const { value, done } = await reader.read(); if (done) { ended = true; return; } text += new TextDecoder().decode(value); } })();
    return { count: () => (text.match(/^data: /gm) || []).length, ended: () => ended, pump, cancel: () => reader.cancel().catch(() => {}) };
  };
  const until = async (check) => { for (let i = 0; i < 100 && !check(); i++) await new Promise((r) => setTimeout(r, 20)); };
  try {
    const bossStream = await open("b1");
    const ashaStream = await open("a1");
    await until(() => bossStream.count() >= 3 && ashaStream.count() >= 3);
    current = [boss]; // Asha's Cash Book access is removed while her stream is open
    const write = await fetch(`${base}/write`, { method: "POST", headers: { "content-type": "application/json", "x-user": "b1" }, body: JSON.stringify({ c: "txns", op: "add", data: { type: "in", amount: 10, date: "2026-12-01" } }) });
    assert.equal(write.status, 200);
    await until(() => bossStream.count() >= 4 && ashaStream.ended());
    assert.equal(bossStream.count(), 4);
    assert.equal(ashaStream.ended(), true);
    assert.equal(ashaStream.count(), 3);
    await bossStream.cancel();
  } finally { server.closeAllConnections?.(); await new Promise((resolve) => server.close(resolve)); }
});

test("the hub home summary counts cash in the box the way the app does", async () => {
  const store = createMemoryStore({ txns: {
    t1: { type: "client", amount: 5000 },
    t2: { type: "client", amount: 1200.5 },
    t3: { type: "in", source: "box", amount: 2000 },
    t4: { type: "in", source: "boss", amount: 999 },
    t5: { type: "client", amount: 700, deleted: true },
    t6: { type: "in", source: "box", amount: 300, status: "rejected" },
    t7: { type: "out", amount: 450 },
  } });
  const viewerApp = await buildApp(viewer, store);
  const outsider = await buildApp(contentOnly, store);
  try {
    const response = await viewerApp.get("/summary");
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { collected: 6200.5, taken: 2000, left: 4200.5 });
    assert.equal((await outsider.get("/summary")).status, 403);
  } finally {
    await Promise.all([viewerApp.close(), outsider.close()]);
  }
});

test("entries the screen could never make are refused", () => {
  const add = (data, who = asha) => planWrite(me(who), { c: "txns", op: "add", data: { type: "out", amount: 100, date: "2026-12-01", ...data } });
  assert.throws(() => add({ type: "gift" }), /Unknown entry type/);
  for (const amount of [0, -5, "abc", null]) assert.throws(() => add({ amount }), /above zero/);
  assert.throws(() => add({ amount: 1000001 }), /10,00,000/);
  assert.throws(() => add({ date: "2026-02-30" }), /valid date/);
  assert.throws(() => add({ date: "2999-01-01" }), /Future dates/);
  assert.throws(() => add({ type: "in", source: "bank" }), /cash source/);
  assert.throws(() => add({ note: { gt: "" } }), /must be text/);
  assert.equal(add({ amount: "250" }).doc.amount, 250);
  assert.equal(add({ note: "x".repeat(300) }).doc.note.length, 140);
  // the entry kinds the screen offers still work
  assert.equal(add({ type: "in", source: "box", category: "From cash box" }).doc.source, "box");
  assert.equal(add({ type: "in", source: "", category: "Funds from Boss" }).doc.type, "in");
  assert.equal(add({ type: "client", client: "Mehta Traders" }).doc.type, "client");
});

test("history is written by the server, and a team member's entry keeps its kind", () => {
  const added = planWrite(me(asha), { c: "txns", op: "add", data: { type: "out", amount: 100, date: "2026-12-01", history: [{ a: "approved", by: "Rajesh Mehta", at: "2020-01-01" }] } });
  assert.equal(added.doc.history.length, 1);
  assert.equal(added.doc.history[0].by, "Asha Rao");
  assert.notEqual(added.doc.history[0].at, "2020-01-01");
  const current = { ...added.doc, history: [{ a: "created", by: "Asha Rao", at: "2026-12-01T10:00:00Z", d: "" }] };
  const edited = planWrite(me(asha), { c: "txns", op: "update", id: "t1", data: { amount: 90, type: "client", source: "box", no: 1, history: [{ a: "edited", by: "Rajesh Mehta", at: "x", d: "Amount ₹100 → ₹90" }] } }, current);
  assert.deepEqual(edited.doc.history.map((h) => [h.a, h.by]), [["created", "Asha Rao"], ["edited", "Asha Rao"]]);
  assert.equal(edited.doc.history[1].d, "Amount ₹100 → ₹90");
  assert.equal(edited.doc.type, "out");
  assert.equal(edited.doc.source, undefined);
  const wiped = planWrite(me(asha), { c: "txns", op: "update", id: "t1", data: { note: "x", history: [] } }, current);
  assert.equal(wiped.doc.history[0].a, "created", "earlier steps cannot be removed");
  const deleted = planWrite(me(asha), { c: "txns", op: "update", id: "t1", data: { deleted: true, deletedBy: "b1", history: [{ a: "deleted" }] } }, current);
  assert.equal(deleted.doc.deletedBy, "a1");
});

test("chat shows the sender's real role, not one sent with the message", () => {
  assert.equal(planWrite({ ...me(asha), title: "HR" }, { c: "chat", op: "add", data: { text: "hi", roleLabel: "Boss" } }).doc.roleLabel, "HR");
  assert.equal(planWrite(me(vikram), { c: "chat", op: "add", data: { text: "hi", roleLabel: "Boss" } }).doc.roleLabel, "Team member");
  assert.equal(planWrite(me(boss), { c: "chat", op: "add", data: { text: "hi" } }).doc.roleLabel, "Boss");
});

test("new entries are numbered by the server and the cash box cannot go below zero", async () => {
  const store = createMemoryStore({ txns: { c1: { type: "client", amount: 1000, no: 7, date: "2026-12-01" } } });
  const ashaApp = await buildApp(asha, store);
  try {
    const take = (amount) => ashaApp.write({ c: "txns", op: "add", data: { type: "in", source: "box", category: "From cash box", amount, date: "2026-12-02", no: 1 } });
    const first = await take(600);
    assert.equal(first.status, 200);
    const { id } = await first.json();
    assert.equal(store.data.txns[id].no, 8);
    const second = await take(500);
    assert.equal(second.status, 409);
    assert.match((await second.json()).error, /Only ₹400 is left in the cash box/);
    assert.equal((await take(400)).status, 200);
    const raise = await ashaApp.write({ c: "txns", op: "update", id, data: { amount: 700 } });
    assert.equal(raise.status, 409);
    assert.equal((await ashaApp.write({ c: "txns", op: "update", id, data: { note: "Courier" } })).status, 200, "other changes to a box entry still save");
  } finally {
    await ashaApp.close();
  }
});
