const { HrError, cleanText } = require("./hiringProcess");

// Hiring pipeline: the candidates HR is talking to, the stage each one is at,
// the next step and when it happens, and a timeline of what changed.
//
// Staff only (mounted inside createHrRouter, behind `protect` and requireModule("hr"):
// reading needs view, changes need edit, deleting needs manage):
//   GET    /candidates          every candidate, most recently updated first, with stage counts
//   POST   /candidates          { name, role, email?, phone?, stage?, nextStep?, nextAt?, notes? }
//   PATCH  /candidates/:id      { version, ...any of the fields above }
//   DELETE /candidates/:id      manage only

const STAGES = Object.freeze(["screening", "interview", "offer", "hired", "closed"]);
const STAGE_LABELS = Object.freeze({ screening: "Screening", interview: "Interview", offer: "Offer", hired: "Hired", closed: "Not moving forward" });
const LIMITS = Object.freeze({ name: 100, role: 100, email: 200, phone: 30, nextStep: 200, notes: 2000 });
const FIELDS = Object.freeze(["name", "role", "email", "phone", "stage", "nextStep", "nextAt", "notes"]);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[0-9 ()-]{6,30}$/;

const actor = (req) => ({ id: String(req.user._id), name: req.user.name || "" });
const notFound = () => new HrError(404, "This candidate no longer exists. They may have been removed.");

/** Checks and tidies the fields present in `body`. With `partial`, missing fields are left out. */
function cleanCandidate(body, { partial = false } = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new HrError(400, "Send the candidate's details.");
  const clean = {};
  const has = (key) => !partial || body[key] !== undefined;
  if (has("name")) clean.name = cleanText(body.name, "The name", { max: LIMITS.name, required: true });
  if (has("role")) clean.role = cleanText(body.role, "The role", { max: LIMITS.role, required: true });
  if (has("email")) {
    clean.email = cleanText(body.email, "The email", { max: LIMITS.email }).toLowerCase();
    if (clean.email && !EMAIL.test(clean.email)) throw new HrError(400, "Enter a valid email address, or leave it empty.");
  }
  if (has("phone")) {
    clean.phone = cleanText(body.phone, "The phone number", { max: LIMITS.phone });
    if (clean.phone && !PHONE.test(clean.phone)) throw new HrError(400, "Enter a phone number with digits only, or leave it empty.");
  }
  if (has("stage")) {
    const stage = body.stage ?? "screening";
    if (!STAGES.includes(stage)) throw new HrError(400, "Choose a stage from the list.");
    clean.stage = stage;
  }
  if (has("nextStep")) clean.nextStep = cleanText(body.nextStep, "The next step", { max: LIMITS.nextStep });
  if (has("nextAt")) {
    const value = body.nextAt;
    if (value == null || value === "") clean.nextAt = null;
    else {
      const date = typeof value === "string" ? new Date(value) : null;
      if (!date || Number.isNaN(date.getTime())) throw new HrError(400, "Choose a valid date and time for the next step.");
      clean.nextAt = date;
    }
  }
  if (has("notes")) clean.notes = cleanText(body.notes, "The notes", { max: LIMITS.notes, multiline: true });
  return clean;
}

const view = (doc) => ({
  id: String(doc._id),
  name: doc.name,
  role: doc.role,
  email: doc.email || "",
  phone: doc.phone || "",
  stage: doc.stage,
  nextStep: doc.nextStep || "",
  nextAt: doc.nextAt || null,
  notes: doc.notes || "",
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
  version: doc.version,
  history: (doc.history || []).slice().reverse(),
});

const counts = (items) => {
  const result = { all: items.length };
  for (const stage of STAGES) result[stage] = 0;
  for (const item of items) result[item.stage] = (result[item.stage] || 0) + 1;
  return result;
};

function addCandidateRoutes(router, { store, logActivity, levelOf }) {
  const canManage = (req) => levelOf(req.user) === "manage";
  const requireJson = (req) => {
    if (!req.is("application/json")) throw new HrError(415, "Send the changes as JSON.");
  };

  router.get("/candidates", async (req, res, next) => {
    try {
      const items = (await store.listCandidates()).map(view);
      res.set("Cache-Control", "no-store").json({ candidates: items, counts: counts(items), stages: STAGES.map((id) => ({ id, label: STAGE_LABELS[id] })) });
    } catch (error) { next(error); }
  });

  router.post("/candidates", async (req, res, next) => {
    try {
      requireJson(req);
      const fields = cleanCandidate(req.body);
      const now = new Date();
      const by = actor(req);
      const saved = await store.addCandidate({ ...fields, createdAt: now, updatedAt: now, createdBy: by, history: [{ at: now, by, kind: "added", to: fields.stage }] });
      await logActivity(req, { action: "hr.candidate_added", module: "hr", details: { role: fields.role, stage: fields.stage } });
      res.status(201).json({ candidate: view(saved) });
    } catch (error) { next(error); }
  });

  router.patch("/candidates/:id", async (req, res, next) => {
    try {
      requireJson(req);
      const version = req.body?.version;
      if (!Number.isInteger(version) || version < 1) throw new HrError(400, "Reload the page and try again.");
      const current = await store.getCandidate(req.params.id);
      if (!current) throw notFound();
      const fields = cleanCandidate(req.body, { partial: true });
      const set = {};
      const changed = [];
      for (const key of FIELDS) {
        if (fields[key] === undefined) continue;
        const before = current[key] instanceof Date ? current[key].toISOString() : current[key] ?? (key === "nextAt" ? null : "");
        const after = fields[key] instanceof Date ? fields[key].toISOString() : fields[key];
        if (String(before ?? "") === String(after ?? "")) continue;
        set[key] = fields[key];
        changed.push(key);
      }
      if (!changed.length) return res.json({ candidate: view(current) });
      const now = new Date();
      const entry = set.stage !== undefined
        ? { at: now, by: actor(req), kind: "stage", from: current.stage, to: set.stage }
        : { at: now, by: actor(req), kind: "edited", fields: changed };
      set.updatedAt = now;
      const updated = await store.updateCandidate(req.params.id, version, set, entry);
      if (!updated) throw notFound();
      await logActivity(req, { action: "hr.candidate_updated", module: "hr", details: { fields: changed, stage: set.stage } });
      res.json({ candidate: view(updated) });
    } catch (error) { next(error); }
  });

  router.delete("/candidates/:id", async (req, res, next) => {
    try {
      if (!canManage(req)) throw new HrError(403, "Only people who can manage HR can remove candidates.");
      const current = await store.getCandidate(req.params.id);
      if (!current || !(await store.removeCandidate(req.params.id))) throw notFound();
      await logActivity(req, { action: "hr.candidate_removed", module: "hr", details: { role: current.role } });
      res.status(204).end();
    } catch (error) { next(error); }
  });
}

module.exports = { addCandidateRoutes, cleanCandidate, STAGES, STAGE_LABELS, LIMITS };
