const test = require("node:test");
const assert = require("node:assert/strict");
const { quoraResultEvidence } = require("../services/quoraResultEvidence");
const at = new Date("2026-11-19T12:00:00Z");
const later = new Date("2026-11-20T12:00:00Z");
test("classifies recorded observations from zero to three met requirements", () => {
  for (let n = 0; n <= 3; n++) {
    const result = { status: "not_done", metadata: { verifiedAt: at }, activityMeta: Object.fromEntries(["followingValidTill", "answersValidTill", "questionsValidTill"].map((key, i) => [key, i < n ? later : null])) };
    const view = quoraResultEvidence(result);
    assert.equal(view.status, n === 3 ? "done" : n ? "partial" : "not_done");
    assert.equal(view.met, n);
  }
});
test("does not invent evidence for unavailable or incomplete legacy observations", () => {
  assert.deepEqual(quoraResultEvidence({ status: "unavailable", metadata: { verifiedAt: at }, activityMeta: {} }), { status: "unavailable", evidence: null, met: null });
  assert.deepEqual(quoraResultEvidence({ status: "suspicious", metadata: { verifiedAt: at }, activityMeta: { followingValidTill: later } }), { status: "suspicious", evidence: null, met: null });
});
