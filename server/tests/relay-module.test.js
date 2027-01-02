const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const requireModule = require("../middleware/requireModule");
const { moduleLevel } = require("../utils/moduleAccess");
const { getModule } = require("../modules/registry");

// The full request flow needs MongoDB. Set RELAY_TEST_MONGO_URI to a throwaway
// database (never a live one) to run it; it drops that database when done.
const TEST_URI = process.env.RELAY_TEST_MONGO_URI;

const person = (id, name, level, extra = {}) => ({ _id: id, name, email: `${name.split(" ")[0].toLowerCase()}@example.test`, role: "employee", modules: level ? [{ key: "relay", level }] : [], ...extra });
const ids = { admin: "64b000000000000000000001", senior: "64b000000000000000000002", team: "64b000000000000000000003", viewer: "64b000000000000000000004", none: "64b000000000000000000005" };
const admin = person(ids.admin, "Riya Admin", "manage");
const senior = person(ids.senior, "Sam Senior", "edit");
const team = person(ids.team, "Tara Team", "edit");
const viewer = person(ids.viewer, "Vic Viewer", "view");
const outsider = person(ids.none, "Olga Outside", null, { modules: [{ key: "content", level: "edit" }] });
const people = [admin, senior, team, viewer, outsider];

const memoryProfiles = (seed = {}) => {
  const roles = new Map(Object.entries(seed));
  return { roles, all: async () => new Map(roles), get: async (id) => roles.get(id) || null, set: async (id, role) => { roles.set(id, role); } };
};

const buildApp = async (user, profiles = memoryProfiles({ [ids.senior]: "senior" })) => {
  const { createRelayRouter } = await import("../modules/relay/index.js");
  const app = express();
  app.use("/api/m/support", (req, res, next) => { req.user = user; next(); }, requireModule("relay"),
    createRelayRouter({ listPeople: async () => people, levelOf: (u) => moduleLevel(u, "relay"), profiles }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}/api/m/support`;
  const call = async (path, method = "GET", body) => {
    const response = await fetch(base + path, { method, headers: { "content-type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    return { status: response.status, body: response.status === 204 ? null : await response.json() };
  };
  return { call, close: () => new Promise((resolve) => server.close(resolve)) };
};

test("SMM Support is an active module with its own database setting", () => {
  const relay = getModule("relay");
  assert.equal(relay.status, "active");
  assert.equal(relay.dbEnv, "MONGODB_URI_RELAY");
  assert.equal(relay.paths.staff, "/m/support");
});

test("hub levels become Relay roles: manage is admin, view is viewer, edit keeps Team or Senior", async () => {
  const { relayRole } = await import("../modules/relay/index.js");
  assert.equal(relayRole("manage", "team"), "admin");
  assert.equal(relayRole("view", "senior"), "viewer");
  assert.equal(relayRole("edit", "senior"), "senior");
  assert.equal(relayRole("edit", null), "team");
});

test("people without Relay are refused; viewers cannot change anything; no database means 503", async () => {
  const none = await buildApp(outsider);
  try { assert.equal((await none.call("/me")).status, 403); } finally { await none.close(); }
  const read = await buildApp(viewer);
  try {
    assert.equal((await read.call("/requests", "POST", {})).status, 403);
    assert.equal((await read.call("/health")).status, 200);
    if (!TEST_URI) assert.equal((await read.call("/me")).status, 503);
  } finally { await read.close(); }
});

test("full flow on a throwaway database", { skip: !TEST_URI && "set RELAY_TEST_MONGO_URI to run" }, async (t) => {
  const relay = await import("../modules/relay/index.js");
  const mongoose = (await import("../modules/relay/db/mongoose.js")).default;
  assert.ok(/127\.0\.0\.1|localhost/.test(TEST_URI), "RELAY_TEST_MONGO_URI must be a local database");
  assert.equal(await relay.connectRelay(TEST_URI), true);
  t.after(async () => { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); });
  const { Service } = await import("../modules/relay/service-model.js");
  await Service.deleteMany({});

  const profiles = memoryProfiles({ [ids.senior]: "senior" });
  const apps = Object.fromEntries(await Promise.all(Object.entries({ admin, senior, team, viewer }).map(async ([key, user]) => [key, await buildApp(user, profiles)])));
  t.after(() => Promise.all(Object.values(apps).map((app) => app.close())));

  // Who am I, and who can take requests
  assert.deepEqual((await apps.senior.call("/me")).body.user, { id: ids.senior, name: "Sam Senior", email: "sam@example.test", role: "senior" });
  assert.equal((await apps.admin.call("/me")).body.user.role, "admin");
  const assignees = (await apps.team.call("/requests/assignees")).body.users;
  assert.deepEqual(assignees.map((user) => user.name), ["Riya Admin", "Sam Senior", "Tara Team"]);

  // Services: managers only
  assert.equal((await apps.team.call("/services", "POST", { serviceId: "543", name: "Views" })).status, 403);
  const created = await apps.admin.call("/services", "POST", { serviceId: "543", name: "Instagram views" });
  assert.equal(created.status, 201);
  const renamed = await apps.admin.call(`/services/${created.body.service.id}`, "PATCH", { name: "Instagram reel views" });
  assert.equal(renamed.body.service.name, "Instagram reel views");
  assert.equal((await apps.viewer.call("/services")).body.services.length, 1);

  // Team roles: managers only; edit people only
  assert.equal((await apps.team.call(`/team/${ids.team}`, "PATCH", { role: "senior" })).status, 403);
  assert.equal((await apps.admin.call(`/team/${ids.viewer}`, "PATCH", { role: "senior" })).status, 400);
  assert.equal((await apps.admin.call(`/team/${ids.admin}`, "PATCH", { role: "team" })).status, 400);
  const promoted = await apps.admin.call(`/team/${ids.team}`, "PATCH", { role: "senior" });
  assert.equal(promoted.body.person.role, "senior");
  assert.equal(profiles.roles.get(ids.team), "senior");
  await apps.admin.call(`/team/${ids.team}`, "PATCH", { role: "team" });
  const roster = (await apps.admin.call("/team")).body.people;
  assert.deepEqual(roster.map((p) => `${p.name}:${p.role}`), ["Riya Admin:admin", "Sam Senior:senior", "Tara Team:team", "Vic Viewer:viewer"]);

  // The SMMQuality lookup helps but never blocks logging; the service is optional.
  delete process.env.SMMQUALITY_API_KEY;
  const logged = await apps.team.call("/requests", "POST", { orderId: "2002", type: "zero_start_count", channel: "button" });
  assert.equal(logged.status, 201);
  assert.match(logged.body.lookupError, /not configured/);
  assert.equal(logged.body.request.createdBy.id, ids.team);
  assert.equal(logged.body.request.flag, "");
  // An open request for the same order and issue is not doubled unless asked.
  const again = await apps.team.call("/requests", "POST", { orderId: "2002", type: "zero_start_count", channel: "whatsapp" });
  assert.equal(again.status, 409);
  assert.equal(again.body.duplicateId, logged.body.request.id);
  assert.equal((await apps.team.call("/requests", "POST", { orderId: "2002", type: "zero_start_count", channel: "whatsapp", allowDuplicate: true })).status, 201);
  assert.equal((await apps.team.call("/requests", "POST", { orderId: "2003", type: "other", channel: "whatsapp" })).status, 400);
  // Sent to admin waits without a 24h check; the customer flag is its own step.
  const sent = await apps.team.call(`/requests/${logged.body.request.id}/actions`, "POST", { action: "status", status: "sent_to_admin", version: logged.body.request.version });
  assert.equal(sent.status, 200);
  assert.equal(sent.body.request.nextCheckAt, null);
  const flagged = await apps.team.call(`/requests/${logged.body.request.id}/actions`, "POST", { action: "flag", flag: "informed", version: sent.body.request.version });
  assert.equal(flagged.body.request.flag, "informed");
  assert.equal(flagged.body.request.history.at(-1).action, "Customer informed");
  assert.equal((await apps.team.call(`/requests/${logged.body.request.id}/actions`, "POST", { action: "flag", flag: "bogus", version: flagged.body.request.version })).status, 400);
  assert.equal((await apps.team.call("/requests", "POST", { orderId: "1001", type: "refill", channel: "whatsapp", serviceRef: created.body.service.id, assigneeId: ids.viewer })).status, 400);

  // Insert a request as the old app would have, then work it.
  const { SupportRequest } = await import("../modules/relay/request-model.js");
  const now = new Date().toISOString();
  const doc = await SupportRequest.create({ orderId: "1001", type: "refill", channel: "whatsapp", createdAt: now, order: { orderId: "1001" }, assignedTo: { id: ids.team, name: "Tara Team" }, history: [] });
  const id = String(doc._id);
  const raised = await apps.team.call(`/requests/${id}/actions`, "POST", { action: "status", status: "in_progress", version: 0 });
  assert.equal(raised.status, 200);
  assert.equal(raised.body.request.history.at(-1).by, "team");
  assert.equal(raised.body.request.history.at(-1).actorId, ids.team);
  const stale = await apps.senior.call(`/requests/${id}/actions`, "POST", { action: "note", note: "late", version: 0 });
  assert.equal(stale.status, 409);
  const moved = await apps.senior.call(`/requests/${id}/actions`, "POST", { action: "assign", assigneeId: ids.senior, version: raised.body.request.version });
  assert.equal(moved.body.request.assignedTo.name, "Sam Senior");
  assert.equal(moved.body.request.history.at(-1).by, "senior");
  assert.equal((await apps.viewer.call(`/requests/${id}/actions`, "POST", { action: "note", note: "x", version: 2 })).status, 403);
  assert.equal((await apps.team.call(`/requests/${id}/undo`, "POST", { version: moved.body.request.version })).status, 409);
  const undone = await apps.senior.call(`/requests/${id}/undo`, "POST", { version: moved.body.request.version });
  assert.equal(undone.body.request.assignedTo.name, "Tara Team");

  // Activity: managers only, counted per hub person
  assert.equal((await apps.senior.call("/admin/activity")).status, 403);
  const activity = (await apps.admin.call("/admin/activity")).body;
  const tara = activity.people.find((p) => p.id === ids.team);
  assert.equal(tara.open, 3); // the request worked above plus the two she logged
  assert.equal(tara.added, 2);
  assert.ok(tara.actions >= 1);
  // A date window: today's actions, newest first; a window far in the future of nothing.
  const today = (await apps.admin.call("/admin/activity?days=1")).body;
  assert.match(today.since, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(today.recent.length >= 1);
  assert.ok(today.recent.every((event) => event.at >= today.since));
  assert.equal((await apps.admin.call("/admin/activity?days=500")).body.since, null);
});
