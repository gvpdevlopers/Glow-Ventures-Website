import test from "node:test";
import assert from "node:assert/strict";
import { canOpenContent, canSeeOrderMoney, hasModule, homePathFor, isHubOwner, levelLabel, moduleLevel } from "../src/utils/hubAccess.js";

const staff = (modules) => ({ role: "employee", hub: { isOwner: false, modules } });

test("admins always manage Content; clients never get modules", () => {
  assert.equal(moduleLevel({ role: "admin", hub: { modules: [] } }, "content"), "manage");
  assert.equal(moduleLevel({ role: "client", hub: { modules: [{ key: "content", level: "manage" }] } }, "content"), null);
});

test("staff only open the modules in their hub summary, at that level", () => {
  const person = staff([{ key: "ranking", level: "view" }]);
  assert.equal(canOpenContent(person), false);
  assert.equal(hasModule(person, "ranking"), true);
  assert.equal(hasModule(person, "ranking", "edit"), false);
  assert.equal(hasModule(staff([{ key: "content", level: "manage" }]), "content", "edit"), true);
});

test("a server without Glow Hub keeps old staff on Content", () => {
  assert.equal(moduleLevel({ role: "employee" }, "content"), "edit");
  assert.equal(moduleLevel({ role: "employee" }, "ranking"), null);
});

test("login lands each role in the right place", () => {
  assert.equal(homePathFor({ role: "admin" }), "/admin");
  assert.equal(homePathFor({ role: "client" }), "/dashboard");
  // Staff land on the hub, which briefs them on their own work, Content or not.
  assert.equal(homePathFor(staff([{ key: "content", level: "edit" }])), "/hub");
  assert.equal(homePathFor(staff([])), "/hub");
});

test("owner flag only counts for admins, and levels read as words", () => {
  assert.equal(isHubOwner({ role: "admin", hub: { isOwner: true } }), true);
  assert.equal(isHubOwner({ role: "employee", hub: { isOwner: true } }), false);
  assert.equal(levelLabel("edit"), "Can edit");
});

test("company order money is for admins and Content managers only", () => {
  assert.equal(canSeeOrderMoney({ role: "admin" }), true);
  assert.equal(canSeeOrderMoney(staff([{ key: "content", level: "manage" }])), true);
  assert.equal(canSeeOrderMoney(staff([{ key: "content", level: "edit" }])), false);
  assert.equal(canSeeOrderMoney(staff([{ key: "content", level: "view" }])), false);
  assert.equal(canSeeOrderMoney({ role: "client" }), false);
});
