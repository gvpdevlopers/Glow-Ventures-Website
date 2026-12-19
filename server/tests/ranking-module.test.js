const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const requireModule = require("../middleware/requireModule");
const { hasModuleAccess } = require("../utils/moduleAccess");
const { getModule } = require("../modules/registry");

// Builds the same chain server.js mounts, with a fake signed-in person instead of `protect`.
const buildApp = async (user) => {
  const { createRankingRouter } = await import("../modules/ranking/index.js");
  const app = express();
  app.use("/api/m/ranking", (req, res, next) => { req.user = user; next(); }, requireModule("ranking"),
    createRankingRouter({ canManage: (req) => hasModuleAccess(req.user, "ranking", "manage") }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}/api/m/ranking`;
  const call = (path, method = "GET") => fetch(base + path, { method, headers: { "content-type": "application/json" }, ...(method === "GET" ? {} : { body: "{}" }) });
  return { call, close: () => new Promise((resolve) => server.close(resolve)) };
};

const staff = (level) => ({ _id: "s1", role: "employee", modules: level ? [{ key: "ranking", level }] : [] });

test("Ranking is an active module with its own database setting", () => {
  const ranking = getModule("ranking");
  assert.equal(ranking.status, "active");
  assert.equal(ranking.dbEnv, "MONGODB_URI_RANKING");
  assert.equal(ranking.paths.staff, "/m/ranking");
});

test("settings and imports need manage; tracking needs edit; reading needs view", async () => {
  const { _test } = await import("../modules/ranking/index.js");
  assert.equal(_test.needsManage("PUT", "/automation/settings/google_india"), true);
  assert.equal(_test.needsManage("PUT", "/search-console/settings"), true);
  assert.equal(_test.needsManage("POST", "/search-console/test"), true);
  assert.equal(_test.needsManage("POST", "/imports/preview"), true);
  assert.equal(_test.needsManage("POST", "/automation/run"), false);
  assert.equal(_test.needsManage("POST", "/rankings/grid"), false);
  assert.equal(_test.needsManage("GET", "/automation/overview"), false);
});

test("people without Ranking are refused before the module runs", async () => {
  const app = await buildApp(staff(null));
  try {
    assert.equal((await app.call("/health")).status, 403);
  } finally { await app.close(); }
});

test("view can read but not write; edit can track but not change settings; manage can", async () => {
  const viewer = await buildApp(staff("view"));
  try {
    assert.equal((await viewer.call("/health")).status, 200);
    assert.equal((await viewer.call("/rankings/grid", "POST")).status, 403);
  } finally { await viewer.close(); }

  const editor = await buildApp(staff("edit"));
  try {
    // Passes the access checks, then stops at the offline database (no DB in tests).
    assert.equal((await editor.call("/rankings/grid", "POST")).status, 503);
    const settings = await editor.call("/automation/settings/google_india", "PUT");
    assert.equal(settings.status, 403);
    assert.match((await settings.json()).error, /manage access/);
  } finally { await editor.close(); }

  const manager = await buildApp(staff("manage"));
  try {
    assert.equal((await manager.call("/automation/settings/google_india", "PUT")).status, 503);
  } finally { await manager.close(); }
});
