const test = require("node:test");
const assert = require("node:assert/strict");
const { proposeRelayMap, checkRelayMap, convertRelay } = require("../utils/relayImport");
const { modulesWith } = require("../utils/moduleGrant");
const { parseOptions } = require("../scripts/importRelay");

const oldUsers = [
  { _id: "r-admin", name: "Riya Admin", email: "Riya@Example.test", role: "admin", disabled: false },
  { _id: "r-sam", name: "Sam Senior", email: "sam.old@example.test", role: "senior", disabled: false },
  { _id: "r-tara", name: "Tara Team", email: "tara@example.test", role: "team", disabled: false },
  { _id: "r-gone", name: "Gone Person", email: "gone@example.test", role: "team", disabled: true },
];
const hubUsers = [
  { _id: "h-riya", name: "Riya A.", email: "riya@example.test", role: "admin" },
  { _id: "h-sam", name: "Sam Senior", email: "sam@example.test", role: "employee", modules: [{ key: "content", level: "edit" }] },
  { _id: "h-client", name: "Tara Team", email: "client@example.test", role: "client" },
];

test("old Relay accounts are matched by email, then by name; disabled ones are skipped", () => {
  const map = proposeRelayMap(oldUsers, hubUsers);
  const by = Object.fromEntries(map.map((entry) => [entry.relayId, entry]));
  assert.deepEqual([by["r-admin"].action, by["r-admin"].hubUserId, by["r-admin"].matchedBy, by["r-admin"].level], ["match", "h-riya", "email", "manage"]);
  assert.deepEqual([by["r-sam"].hubUserId, by["r-sam"].matchedBy, by["r-sam"].role], ["h-sam", "name", "senior"]);
  assert.deepEqual([by["r-tara"].action, by["r-tara"].hubUserId], ["invite", null]); // the client with the same name is never matched
  assert.equal(by["r-gone"].action, "skip");
  assert.deepEqual(checkRelayMap(map, hubUsers), []);
});

test("a reviewed map is checked before anything is written", () => {
  const map = proposeRelayMap(oldUsers, hubUsers).map((entry) => ({ ...entry }));
  const entry = (id) => map.find((item) => item.relayId === id);
  entry("r-sam").hubUserId = "h-riya";
  entry("r-tara").relayEmail = "sam@example.test";
  entry("r-admin").role = "boss";
  const problems = checkRelayMap(map, hubUsers);
  assert.ok(problems.some((problem) => /used twice/.test(problem)));
  assert.ok(problems.some((problem) => /already uses/.test(problem)));
  assert.ok(problems.some((problem) => /team or senior/.test(problem)));
  assert.match(checkRelayMap([{ relayId: "x", relayEmail: "x@e.test", action: "match", hubUserId: "h-client", level: "edit", role: "team" }], hubUsers)[0], /client account/);
});

test("requests point at hub accounts; undo data is dropped; unknown people keep their name", () => {
  const requests = [{
    _id: "q1",
    createdBy: { id: "r-tara", name: "Tara" },
    assignedTo: { id: "r-gone", name: "Gone Person" },
    history: [{ action: "Logged request", actorId: "r-tara", actorName: "Tara" }, { action: "Old", by: "team" }],
    undo: { by: "r-tara", previous: {} },
  }];
  const { requests: [doc], warnings } = convertRelay(requests, { "r-tara": { id: "h-tara", name: "Tara Team" } });
  assert.deepEqual(doc.createdBy, { id: "h-tara", name: "Tara Team" });
  assert.deepEqual(doc.assignedTo, { id: "r-gone", name: "Gone Person" });
  assert.equal(doc.history[0].actorId, "h-tara");
  assert.equal(doc.history[0].actorName, "Tara"); // history keeps the name recorded at the time
  assert.equal(doc.undo, null);
  assert.equal(warnings.length, 1);
});

test("Relay is added to a person's modules without lowering anything", () => {
  assert.deepEqual(modulesWith({ role: "employee" }, "relay", "edit"), [{ key: "content", level: "edit" }, { key: "relay", level: "edit" }]);
  assert.deepEqual(modulesWith({ role: "employee", modules: [{ key: "relay", level: "manage" }] }, "relay", "edit"), [{ key: "relay", level: "manage" }]);
});

test("the import script needs all three database names and a map file", () => {
  assert.throws(() => parseOptions(["--database", "core", "--source-database", "old", "--map", "m.json"]), /--relay-database is required/);
  assert.throws(() => parseOptions(["--database", "core", "--source-database", "old", "--relay-database", "new"]), /--map is required/);
  assert.deepEqual(parseOptions(["--database", "core", "--source-database", "old", "--relay-database", "new", "--map", "m.json", "--apply"]),
    { database: "core", sourceDatabase: "old", relayDatabase: "new", map: "m.json", apply: true });
});
