import test from "node:test";
import assert from "node:assert/strict";
import { ctrHash, ctrPages } from "../src/modules/ctr/navigation.js";

const visible = (level) => ctrPages.filter((page) => ctrHash(page, level)).map((page) => page.title);

test("managers get the admin screens, including CTR checks", () => {
  const titles = visible("manage");
  assert.ok(titles.includes("Quora CTR"));
  assert.ok(!titles.includes("My accounts")); // an employee screen only
  assert.equal(ctrHash(ctrPages.find((page) => page.title === "Reddit accounts"), "manage"), "/admin/reddit");
});

test("edit gets the employee screens; view also loses the add screens", () => {
  assert.equal(ctrHash(ctrPages.find((page) => page.title === "Reddit accounts"), "edit"), "/employee/reddit");
  assert.ok(visible("edit").includes("Add accounts"));
  assert.ok(!visible("edit").some((title) => title.endsWith(" CTR")));
  assert.deepEqual(visible("view").filter((title) => ["Add accounts", "My accounts"].includes(title)), []);
  assert.equal(ctrHash(ctrPages[0], null), null);
  assert.ok(ctrPages.every((page) => page.path.startsWith("/m/ctr")));
});
