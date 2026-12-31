// Black-box checks against the running API: who can reach what, and how it
// answers hostile input. Nothing here knows the server's code.
import { test, expect, request as playwrightRequest } from "@playwright/test";
import { accounts, ids, sessionCookie } from "./helpers.mjs";

const api = () => process.env.E2E_API_URL.replace(/\/$/, "");
const ui = () => new URL(process.env.E2E_BASE_URL).origin;
const at = (path) => `${api()}${path}`;

/**
 * A browser-like client: sends the dashboard's Origin and carries a session cookie. By default it
 * reuses the role's saved session; `fresh` signs in again (for tests that end sessions).
 */
async function session(role, { origin = ui(), headers = {}, fresh = false } = {}) {
  const storageState = role && !fresh ? { cookies: [{ ...sessionCookie(role), expires: -1, secure: false }], origins: [] } : undefined;
  const context = await playwrightRequest.newContext({ extraHTTPHeaders: { Origin: origin, ...headers }, storageState });
  if (role && fresh) {
    const res = await context.post(at("/auth/login"), { data: { identifier: accounts()[role], password: process.env.E2E_PASSWORD } });
    expect(res.status(), `login as ${role}`).toBe(200);
  }
  return context;
}

const PROTECTED = [
  "/auth/me", "/orders", "/orders/admin", "/orders/staff", "/users", "/coupons/admin", "/contact-submissions",
  "/hub/modules", "/hub/admin/activity", "/packages/admin", "/services/admin", "/cod/assigned",
  "/m/support/requests", "/m/cashbook/me", "/m/ctr/quora-accounts", "/m/ranking/keywords",
];

test("every private endpoint refuses visitors without a session", async () => {
  const anon = await session(null);
  for (const path of PROTECTED) {
    const res = await anon.get(at(path));
    expect(res.status(), path).toBe(401);
  }
  // Public endpoints stay open.
  expect((await anon.get(at("/services/public"))).status()).toBe(200);
  expect((await anon.get(at("/health"))).status()).toBe(200);
  await anon.dispose();
});

test("each role reaches only its own areas", async () => {
  const expectations = {
    client: { ok: ["/orders", "/auth/me"], denied: ["/hub/insights/content", "/hub/notifications/content", "/hub/summary/content", "/m/support/notifications", "/orders/admin", "/orders/staff", "/users", "/coupons/admin", "/contact-submissions", "/hub/admin/activity", "/packages/admin", "/m/support/requests", "/m/cashbook/me", "/m/ctr/quora-accounts", "/m/ranking/keywords"] },
    outsider: { ok: ["/auth/me", "/hub/modules"], denied: ["/hub/insights/content", "/hub/notifications/content", "/hub/summary/content", "/m/support/summary", "/m/cashbook/summary", "/orders/staff", "/orders/admin", "/users", "/m/support/requests", "/m/cashbook/me", "/m/ctr/quora-accounts", "/m/ranking/keywords"] },
    viewer: { ok: ["/m/support/requests", "/m/cashbook/me"], denied: ["/orders/staff", "/users", "/m/ctr/quora-accounts", "/m/ranking/keywords"] },
    // Content insights are company money: owners and managers only (Content edit is not enough).
    staff: { ok: ["/hub/notifications/content", "/hub/summary/content", "/m/support/notifications", "/orders/staff", "/m/support/requests", "/m/cashbook/me"], denied: ["/hub/insights/content", "/orders/admin", "/users", "/hub/admin/activity", "/contact-submissions"] },
    owner: { ok: ["/orders/admin", "/users", "/hub/admin/activity", "/contact-submissions", "/m/support/requests", "/m/cashbook/me"], denied: [] },
  };
  for (const [role, { ok, denied }] of Object.entries(expectations)) {
    const client = await session(role);
    for (const path of ok) expect((await client.get(at(path))).status(), `${role} ${path}`).toBe(200);
    for (const path of denied) expect((await client.get(at(path))).status(), `${role} ${path}`).toBe(403);
    await client.dispose();
  }
});

test("view-only and non-admin people cannot change data or promote themselves", async () => {
  const viewer = await session("viewer");
  const write = await viewer.post(at("/m/support/requests"), { data: { orderId: "999001", type: "refill", channel: "whatsapp" } });
  expect(write.status()).toBe(403);
  await viewer.dispose();

  const staff = await session("staff");
  expect((await staff.patch(at(`/users/${ids().staff}/owner`), { data: { isOwner: true } })).status()).toBe(403);
  expect((await staff.patch(at(`/users/${ids().staff}/modules`), { data: { modules: [{ key: "ctr", level: "manage" }] } })).status()).toBe(403);
  await staff.dispose();

  const client = await session("client");
  expect((await client.patch(at(`/orders/admin/${ids().order}/status`), { data: { orderStatus: "completed" } })).status()).toBe(403);
  expect((await client.patch(at(`/orders/staff/${ids().order}/payment-status`), { data: { paymentStatus: "paid" } })).status()).toBe(403);
  await client.dispose();
});

test("a client cannot read another client's order", async () => {
  const other = await session("client2", { fresh: true });
  const direct = await other.get(at(`/orders/${ids().order}`));
  expect(direct.status()).toBe(404);
  const list = await other.get(at("/orders"));
  expect(list.status()).toBe(200);
  expect(JSON.stringify(await list.json())).not.toContain(ids().order);
  await other.dispose();

  const owner = await session("client");
  expect((await owner.get(at(`/orders/${ids().order}`))).status()).toBe(200);
  await owner.dispose();
});

test("login refuses operator injection and wrong types without signing anyone in", async () => {
  const anon = await session(null);
  for (const data of [
    { identifier: { $ne: null }, password: { $ne: null } },
    { identifier: accounts().owner, password: { $gt: "" } },
    { identifier: [accounts().owner], password: process.env.E2E_PASSWORD },
  ]) {
    const res = await anon.post(at("/auth/login"), { data });
    expect(res.status(), JSON.stringify(data)).toBe(400);
    expect(res.headers()["set-cookie"] || "").not.toContain("content_dashboard_session=");
  }
  const wrong = await anon.post(at("/auth/login"), { data: { identifier: accounts().owner, password: "not-the-password" } });
  expect(wrong.status()).toBe(401);
  await anon.dispose();
});

test("prototype-pollution and operator keys in bodies are refused everywhere", async () => {
  const owner = await session("owner");
  const polluted = await owner.fetch(at("/coupons/admin"), { method: "POST", headers: { "Content-Type": "application/json" }, data: '{"code":"X1","__proto__":{"isOwner":true}}' });
  expect(polluted.status()).toBe(400);
  const operator = await owner.post(at("/m/support/requests"), { data: { orderId: { $gt: "" }, type: "refill" } });
  expect(operator.status()).toBe(400);
  const cashbook = await owner.post(at("/m/cashbook/write"), { data: { op: "add", entry: { $where: "1" } } });
  expect(cashbook.status()).toBe(400);
  await owner.dispose();
});

test("cookie sessions refuse writes from other sites (CSRF)", async () => {
  const owner = await session("owner");
  const me = await owner.get(at("/auth/me"));
  expect(me.status()).toBe(200);
  const target = at(`/orders/admin/${ids().order}/notes`);
  const evil = await owner.patch(target, { data: { adminNotes: "csrf" }, headers: { Origin: "https://evil.example" } });
  expect(evil.status()).toBe(403);
  const none = await owner.patch(target, { data: { adminNotes: "csrf" }, headers: { Origin: "" } });
  expect([403]).toContain(none.status());
  await owner.dispose();
});

test("CORS only answers the dashboard's own origin", async () => {
  const anon = await playwrightRequest.newContext();
  const evil = await anon.fetch(at("/auth/me"), { method: "OPTIONS", headers: { Origin: "https://evil.example", "Access-Control-Request-Method": "GET" } });
  expect(evil.headers()["access-control-allow-origin"]).toBeUndefined();
  const good = await anon.fetch(at("/auth/me"), { method: "OPTIONS", headers: { Origin: ui(), "Access-Control-Request-Method": "GET" } });
  expect(good.headers()["access-control-allow-origin"]).toBe(ui());
  await anon.dispose();
});

test("session cookie and responses carry safe settings", async () => {
  const anon = await playwrightRequest.newContext({ extraHTTPHeaders: { Origin: ui() } });
  const res = await anon.post(at("/auth/login"), { data: { identifier: accounts().owner, password: process.env.E2E_PASSWORD } });
  const cookie = res.headers()["set-cookie"];
  expect(cookie).toMatch(/HttpOnly/i);
  expect(cookie).toMatch(/SameSite=Lax/i);
  expect(JSON.stringify(await res.json())).not.toMatch(/eyJ[\w-]+\.[\w-]+\./); // no token in the body
  const me = await anon.get(at("/auth/me"));
  const headers = me.headers();
  expect(headers["x-powered-by"]).toBeUndefined();
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["cache-control"]).toBe("no-store");
  expect(JSON.stringify(await me.json())).not.toMatch(/password|tokenVersion/i);
  await anon.dispose();
});

test("bad IDs, broken JSON and unknown paths get clean 4xx answers, never a crash", async () => {
  const owner = await session("owner");
  for (const path of ["/orders/admin/not-an-id", "/users/not-an-id", "/contact-submissions/not-an-id", "/services/admin/not-an-id", "/coupons/admin/not-an-id/usages", "/m/ranking/keywords/not-an-id"]) {
    const res = await owner.get(at(path));
    expect(res.status(), path).toBeGreaterThanOrEqual(400);
    expect(res.status(), path).toBeLessThan(500);
  }
  for (const [method, path] of [["patch", "/coupons/admin/not-an-id"], ["delete", "/orders/admin/not-an-id"], ["get", "/orders/admin/not-an-id/ad-credit"],
    ["patch", "/packages/admin/not-an-id"], ["patch", "/users/not-an-id/status"], ["delete", "/contact-submissions/not-an-id"]]) {
    const res = await owner[method](at(path), method === "get" || method === "delete" ? {} : { data: {} });
    expect(res.status(), `${method} ${path}`).toBe(400);
  }
  const client = await session("client");
  expect((await client.get(at("/drafts/not-an-id"))).status()).toBe(400);
  await client.dispose();
  const relay = await owner.post(at("/m/support/requests/not-an-id/actions"), { data: { action: "close" } });
  expect(relay.status()).toBeLessThan(500);
  const broken = await owner.fetch(at(`/orders/admin/${ids().order}/notes`), { method: "PATCH", headers: { "Content-Type": "application/json" }, data: "{nope" });
  expect(broken.status()).toBe(400);
  expect(await broken.text()).not.toMatch(/at .*\.js|SyntaxError/);
  const unknown = await owner.get(at("/definitely/not/here"));
  expect(unknown.status()).toBe(404);
  expect(unknown.headers()["content-type"]).toContain("application/json");
  await owner.dispose();
});

test("signing out ends the session everywhere, and a deactivated account is locked out", async () => {
  const first = await session("outsider", { fresh: true });
  const second = await session("outsider", { fresh: true });
  expect((await first.post(at("/auth/logout"))).status()).toBe(200);
  expect((await second.get(at("/auth/me"))).status()).toBe(401);
  await first.dispose(); await second.dispose();

  const victim = await session("client2", { fresh: true });
  const owner = await session("owner");
  expect((await owner.patch(at(`/users/${ids().client2}/status`), { data: { isActive: false } })).status()).toBe(200);
  expect((await victim.get(at("/orders"))).status()).toBe(401);
  const relogin = await victim.post(at("/auth/login"), { data: { identifier: accounts().client2, password: process.env.E2E_PASSWORD } });
  expect(relogin.status()).not.toBe(200);
  expect((await owner.patch(at(`/users/${ids().client2}/status`), { data: { isActive: true } })).status()).toBe(200);
  await victim.dispose(); await owner.dispose();
});

test("public contact form: validation, spam trap and per-visitor limit", async () => {
  // Each check uses its own documentation-range address (the API trusts the local proxy hop).
  const visitor = (ip) => session(null, { headers: { "X-Forwarded-For": ip } });
  const enquiry = { name: "Asha Rao", email: "asha@example.com", phone: "+91 98765 43210", service: "SEO", message: "We would like help with search rankings." };

  const a = await visitor("203.0.113.10");
  expect((await a.post(at("/contact-submissions"), { data: { ...enquiry, email: "nope" } })).status()).toBe(400);
  expect((await a.post(at("/contact-submissions"), { data: { ...enquiry, message: { $gt: "" } } })).status()).toBe(400);
  expect((await a.post(at("/contact-submissions"), { data: { ...enquiry, message: "" } })).status()).toBe(201); // project details are optional
  expect((await a.post(at("/contact-submissions"), { data: { ...enquiry, website: "https://spam.example" } })).status()).toBe(201);
  await a.dispose();

  const owner = await session("owner");
  const stored = await (await owner.get(at("/contact-submissions"))).json();
  expect(JSON.stringify(stored)).not.toContain("spam.example");

  const flood = await visitor("203.0.113.20");
  const codes = [];
  for (let i = 0; i < 10; i += 1) codes.push((await flood.post(at("/contact-submissions"), { data: enquiry })).status());
  expect(codes.slice(0, 8).every((code) => code === 201)).toBe(true);
  expect(codes.slice(8)).toEqual([429, 429]);
  await flood.dispose();

  const fresh = await visitor("203.0.113.30");
  expect((await fresh.post(at("/contact-submissions"), { data: enquiry })).status()).toBe(201);
  await fresh.dispose(); await owner.dispose();
});
