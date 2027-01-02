import test from "node:test";
import assert from "node:assert/strict";
import { parseQuickTask } from "../src/modules/tasks/quickAddText.js";

test("quick add reads a day word only at the end", () => {
  const today = "2027-01-02"; // a Saturday
  assert.deepEqual(parseQuickTask("Post the reel tomorrow", today), { title: "Post the reel", dueDate: "2027-01-03" });
  assert.deepEqual(parseQuickTask("Call Riya today", today), { title: "Call Riya", dueDate: "2027-01-02" });
  assert.deepEqual(parseQuickTask("Send invoice by Monday", today), { title: "Send invoice", dueDate: "2027-01-04" });
  assert.deepEqual(parseQuickTask("Weekly report sat", today), { title: "Weekly report", dueDate: "2027-01-09" });
  assert.deepEqual(parseQuickTask("Plan the Monday shoot", today), { title: "Plan the Monday shoot", dueDate: "" });
  assert.deepEqual(parseQuickTask("tomorrow", today), { title: "tomorrow", dueDate: "" });
});
