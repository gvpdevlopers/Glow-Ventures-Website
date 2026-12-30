const test = require("node:test");
const assert = require("node:assert/strict");
const { summarize, shiftDay, bucketOf } = require("../services/ctrSummary.service");

test("shiftDay moves across month and year ends", () => {
  assert.equal(shiftDay("2026-12-30", 3), "2027-01-02");
  assert.equal(shiftDay("2026-03-01", -1), "2026-02-28");
});

test("partial and suspicious both count as needs review; unknown statuses are skipped", () => {
  assert.equal(bucketOf("partial"), "review");
  assert.equal(bucketOf("suspicious"), "review");
  assert.equal(bucketOf("done"), "done");
  assert.equal(bucketOf("something"), null);
});

test("summarize splits this period from the one before, by day and by person", () => {
  const today = "2026-12-30";
  const summary = summarize([
    { date: "2026-12-30", status: "done", person: "a" },
    { date: "2026-12-30", status: "not_done", person: "b" },
    { date: "2026-12-24", status: "partial", person: "a" },
    { date: "2026-12-23", status: "done", person: "a" }, // the day before a 7-day period starts
    { date: "2026-12-16", status: "done", person: "a" }, // older than both periods
    { date: "2026-12-31", status: "done", person: "a" }, // after today
  ], { days: 7, today });
  assert.equal(summary.from, "2026-12-24");
  assert.equal(summary.previousFrom, "2026-12-17");
  assert.equal(summary.daily.length, 7);
  assert.deepEqual(summary.daily.at(-1), { date: "2026-12-30", done: 1, review: 0, not_done: 1, unavailable: 0, pending: 0, total: 2 });
  assert.equal(summary.totals.total, 3);
  assert.equal(summary.totals.review, 1);
  assert.equal(summary.previous.total, 1);
  assert.equal(summary.previousDaily.length, 7);
  assert.equal(summary.previousDaily.at(-1).date, "2026-12-23");
  assert.equal(summary.previousDaily.at(-1).done, 1);
  assert.deepEqual(summary.people.map((person) => [person.id, person.total, person.done]), [["a", 2, 1], ["b", 1, 0]]);
});
