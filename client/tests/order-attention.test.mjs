import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Loaded through Vite: the util's imports have no file extensions.
let server;
let cacheDirectory;
let attentionItems;
before(async () => {
  cacheDirectory = await mkdtemp(join(tmpdir(), "glow-attention-vite-"));
  server = await createServer({ configFile: false, cacheDir: cacheDirectory, optimizeDeps: { noDiscovery: true, entries: [] }, server: { middlewareMode: true }, appType: "custom" });
  ({ attentionItems } = await server.ssrLoadModule("/src/utils/orderAttention.js"));
});
after(async () => { await server?.close(); await rm(cacheDirectory, { recursive: true, force: true }); });

// The admin overview's Needs attention list: one row per order, every issue on it, the most urgent first.
const now = new Date("2026-12-30T10:00:00Z");
const order = (id, extra) => ({ _id: id, orderNumber: `GV-${id}`, client: { name: "Client" }, orderStatus: "pending", paymentStatus: "pending", amount: 1000, createdAt: "2026-12-20T10:00:00Z", ...extra });

test("an order with several issues is one row that lists them all, the most urgent deciding the step", () => {
  const items = attentionItems([
    order("a", { paymentMethod: "cod" }),
    order("b", { dueDate: "2026-12-25T00:00:00Z", paymentMethod: "cod", assignedTo: { _id: "u1", name: "Neha" } }),
    order("c", { orderStatus: "completed", paymentStatus: "paid", assignedTo: { _id: "u1", name: "Neha" }, updatedAt: "2026-12-28T10:00:00Z" }),
    order("d", { orderStatus: "completed", paymentStatus: "paid", assignedTo: { _id: "u1" }, deliveryLink: "https://x.test" }),
  ], { root: "/admin/orders", now });
  assert.deepEqual(items.map((item) => item.id), ["b", "a", "c"], "overdue first, then not assigned, then no delivery link; nothing for d");
  assert.deepEqual(items[0].issues.map((issue) => issue.kind), ["overdue", "collect"]);
  assert.equal(items[0].action.label, "Open");
  assert.equal(items[0].owner, "Neha");
  assert.deepEqual(items[1].issues.map((issue) => issue.kind), ["unassigned", "collect"]);
  assert.equal(items[1].action.label, "Assign");
  assert.equal(items[1].owner, "");
  assert.equal(items[2].action.to, "/admin/orders/c?tab=deliverables");
});

test("each row waits from when its first issue began, not from the order date", () => {
  const [overdue, delivery] = attentionItems([
    order("a", { dueDate: "2026-12-27T00:00:00Z", assignedTo: { _id: "u1" } }),
    order("b", { orderStatus: "completed", paymentStatus: "paid", assignedTo: { _id: "u1" }, statusHistory: [{ newStatus: "completed", changedAt: "2026-12-29T09:00:00Z" }] }),
  ], { root: "/admin/orders", now });
  assert.equal(overdue.since, "2026-12-27T00:00:00");
  assert.equal(delivery.since, "2026-12-29T09:00:00Z");
});

test("money due is amber, overdue red, and cancelled orders never need attention", () => {
  const items = attentionItems([
    order("a", { dueDate: "2026-12-27T00:00:00Z", paymentMethod: "cheque", assignedTo: { _id: "u1" } }),
    order("b", { orderStatus: "cancelled", paymentMethod: "cod" }),
  ], { root: "/admin/orders", now });
  assert.equal(items.length, 1);
  assert.deepEqual(items[0].issues.map((issue) => [issue.kind, issue.tone]), [["overdue", "danger"], ["collect", "warning"]]);
  assert.match(items[0].issues[1].label, /^Cheque due ₹1,000$/);
});
