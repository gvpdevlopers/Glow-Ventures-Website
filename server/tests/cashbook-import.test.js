const test = require("node:test");
const assert = require("node:assert/strict");
const { readCashbookData, proposeAccountMap, checkAccountMap, modulesWithCashbook, convertCashbook } = require("../utils/cashbookImport");
const { parseOptions } = require("../scripts/importCashbook");

const data = readCashbookData({
  accounts: {
    boss: { username: "boss", name: "Rajesh Mehta", role: "admin", salt: "s", hash: "h" },
    asha: { username: "asha", name: "Asha R", role: "staff", title: "HR", salt: "s", hash: "h" },
    vikram: { username: "vikram", name: "Vikram Shah", role: "staff", title: "Project Manager", salt: "s", hash: "h" },
    newbie: { username: "newbie", name: "New Person", role: "staff", salt: "s", hash: "h" },
  },
  txns: {
    t1: { type: "out", amount: 100, holder: "Asha R", createdBy: "asha", history: [{ a: "edit", by: "Asha R" }] },
    t2: { type: "in", amount: 500, holder: "Vikram Shah", createdBy: "boss" },
    t3: { type: "out", amount: 20, holder: "Gone Person", createdBy: "gone" },
  },
  chat: { m1: { from: "asha", name: "Asha R", text: "Bill shared", at: "2026-12-01T00:00:00Z" } },
  sessions: { secret: { u: "boss" } },
});

const hubUsers = [
  { _id: "h-boss", name: "Rajesh Mehta", email: "rajesh@example.com", role: "admin", modules: [] },
  { _id: "h-asha", name: "Asha Rao", username: "asha", role: "employee" },
  { _id: "h-vik", name: "Vikram Shah", email: "vikram@example.com", role: "employee", modules: [{ key: "ranking", level: "view" }] },
  { _id: "h-client", name: "New Person", role: "client" },
];

test("old logins are matched by username, then by exact name; others get invites", () => {
  const map = proposeAccountMap(data.accounts, hubUsers);
  const by = Object.fromEntries(map.map((entry) => [entry.cashbookUsername, entry]));
  assert.equal(map[0].cashbookUsername, "boss"); // the Boss is listed first
  assert.deepEqual([by.boss.action, by.boss.hubUserId, by.boss.matchedBy, by.boss.level], ["match", "h-boss", "name", "manage"]);
  assert.deepEqual([by.asha.hubUserId, by.asha.matchedBy, by.asha.level], ["h-asha", "username", "edit"]);
  assert.equal(by.vikram.hubUserId, "h-vik");
  // Clients are never matched.
  assert.deepEqual([by.newbie.action, by.newbie.newUsername, by.newbie.hubUserId], ["invite", "newbie", null]);
  assert.ok(map.every((entry) => !("hash" in entry) && !("salt" in entry)));
});

test("a reviewed map is checked before anything is written", () => {
  const map = proposeAccountMap(data.accounts, hubUsers);
  assert.deepEqual(checkAccountMap(map, hubUsers), []);
  const bad = map.map((entry) => ({ ...entry }));
  const entry = (username) => bad.find((item) => item.cashbookUsername === username);
  entry("asha").hubUserId = "h-boss"; // two old logins on one hub account
  entry("newbie").newUsername = "asha"; // taken
  let problems = checkAccountMap(bad, hubUsers);
  assert.ok(problems.some((problem) => /used twice/.test(problem)));
  assert.ok(problems.some((problem) => /is taken/.test(problem)));
  entry("vikram").action = "merge";
  problems = checkAccountMap(bad, hubUsers);
  assert.ok(problems.some((problem) => /used twice/.test(problem)));
  assert.ok(problems.some((problem) => /is taken/.test(problem)));
  assert.ok(problems.some((problem) => /action must be/.test(problem)));
  assert.match(checkAccountMap([{ cashbookUsername: "x", action: "match", hubUserId: "h-client", level: "edit" }], hubUsers)[0], /client account/);
});

test("adding Cash Book keeps current access and never lowers a level", () => {
  assert.deepEqual(modulesWithCashbook({ role: "employee" }, "edit"), [{ key: "content", level: "edit" }, { key: "cashbook", level: "edit" }]);
  assert.deepEqual(modulesWithCashbook({ role: "admin", modules: [] }, "manage"), [{ key: "cashbook", level: "manage" }]);
  assert.deepEqual(modulesWithCashbook({ role: "employee", modules: [{ key: "cashbook", level: "manage" }] }, "edit"), [{ key: "cashbook", level: "manage" }]);
  assert.deepEqual(modulesWithCashbook({ role: "employee", modules: [{ key: "cashbook", level: "view" }] }, "edit"), [{ key: "cashbook", level: "edit" }]);
});

test("entries and chat point at hub accounts; names follow the hub; secrets are dropped", () => {
  const map = proposeAccountMap(data.accounts, hubUsers);
  const people = { boss: { id: "h-boss", name: "Rajesh Mehta" }, asha: { id: "h-asha", name: "Asha Rao" }, vikram: { id: "h-vik", name: "Vikram Shah" }, newbie: { id: "h-new", name: "New Person" } };
  const result = convertCashbook(data, people, map);
  const t1 = result.txns.find((txn) => txn._id === "t1");
  assert.deepEqual([t1.holder, t1.createdBy, t1.history[0].by], ["Asha Rao", "h-asha", "Asha Rao"]);
  assert.equal(result.txns.find((txn) => txn._id === "t2").createdBy, "h-boss");
  assert.equal(result.txns.find((txn) => txn._id === "t3").createdBy, "gone");
  assert.equal(result.warnings.length, 1);
  assert.deepEqual(result.chat[0], { _id: "m1", from: "h-asha", name: "Asha Rao", text: "Bill shared", at: "2026-12-01T00:00:00Z" });
  assert.deepEqual(result.profiles.sort((a, b) => a._id.localeCompare(b._id)), [{ _id: "h-asha", title: "HR" }, { _id: "h-vik", title: "Project Manager" }]);
  assert.deepEqual(result.renamed, [{ from: "Asha R", to: "Asha Rao" }]);
  assert.ok(!JSON.stringify(result).includes("secret"));
});

test("the import script needs a data file, a map file and the core database name", () => {
  assert.throws(() => parseOptions(["--data", "d.json", "--database", "core"]), /--map is required/);
  assert.throws(() => parseOptions(["--data", "d.json", "--map", "m.json"]), /--database is required/);
  assert.throws(() => parseOptions(["--data", "d.json", "--map", "m.json", "--database", "core", "--force"]), /Unknown argument/);
  assert.deepEqual(parseOptions(["--data", "d.json", "--map", "m.json", "--database", "core", "--cashbook-database", "cashbook", "--apply"]),
    { data: "d.json", map: "m.json", database: "core", cashbookDatabase: "cashbook", apply: true });
});
