const express = require("express");
const { rejectUnsafeKeys } = require("../../middleware/security");
const { HrError, cleanText } = require("./hiringProcess");
const { FIELD_TYPES, LIMITS, ANSWER_LIMITS, normalizeBillingForm, formOf, cleanAnswers, agreementOf } = require("./billingForm");
const { reference, ist, responseTable, responseWorkbook } = require("./responseTable");
const ActivityLog = require("../../models/ActivityLog");
const { officeDayStart } = require("../../utils/officeDay");

// Billing & Service Agreement routes.
//
// Staff (mounted inside createHrRouter, behind `protect` and requireModule("hr"):
// reading needs view, changes need edit, deleting and backup settings need manage):
//   GET    /billing-form                    the form as the editor shows it
//   PUT    /billing-form                    saves { form, revision }
//   GET    /billing/responses               every response, newest first
//   GET    /billing/responses/export        all responses as an Excel file
//   GET    /billing/responses/:id           one response with its acceptance record and history
//   PATCH  /billing/responses/:id           { version, answers?, status?, notes? }
//   DELETE /billing/responses/:id           manage only
//   GET    /billing/backup                  the Google Sheet backup's state
//   PUT    /billing/backup                  { sheet: link } connects a sheet ("" disconnects); manage only
//   POST   /billing/backup/sync             writes the sheet now
//   GET    /summary, /notifications         for the hub home and the bell
//
// Public, no login (publicBillingAgreement below), for the website's /billing-agreement page:
//   GET  /    the form
//   POST /    { answers, accepted, formRevision } stores a response, returns its reference

const FORM_ID = "billing-form";
const FORM_PATH = "/billing-agreement";
const STATUSES = Object.freeze(["new", "reviewed"]);
const NOTES_MAX = 2000;
const NOTIFY_DAYS = 14;

const actor = (req) => ({ id: String(req.user._id), name: req.user.name || "" });
const requireJson = (req) => {
  if (!req.is("application/json")) throw new HrError(415, "Send the changes as JSON.");
};
const notFound = () => new HrError(404, "This response no longer exists. It may have been deleted.");

const formEditorView = (doc) => ({
  form: formOf(doc),
  revision: doc?.revision || 0,
  updatedAt: doc?.updatedAt || null,
  updatedBy: doc?.updatedBy?.name || null,
  publicPath: FORM_PATH,
  fieldTypes: FIELD_TYPES,
  limits: LIMITS,
});

/** The first answer, in form order, that names the client: shown as the response's title. */
const headline = (doc, form) => {
  for (const field of form.fields) {
    const value = String(doc.answers?.[field.id] ?? "").trim();
    if (value && (field.type === "text" || field.type === "textarea")) return value.split("\n")[0];
  }
  return "";
};

/**
 * The fields a response can be edited with: the form's current fields, then any
 * field it was sent with that has since been removed from the form (as plain text).
 */
const fieldsFor = (doc, form) => {
  const fields = form.fields.map((field) => ({ ...field, removed: false }));
  const known = new Set(fields.map((field) => field.id));
  for (const field of doc.fields || []) {
    if (known.has(field.id)) continue;
    known.add(field.id);
    const answered = String(doc.answers?.[field.id] ?? "") || String(doc.submitted?.answers?.[field.id] ?? "");
    if (!answered) continue;
    const type = Object.hasOwn(FIELD_TYPES, field.type) && field.type !== "select" ? field.type : "text";
    fields.push({ id: field.id, label: field.label, help: "", type, required: false, options: [], removed: true });
  }
  return fields;
};

const listItem = (doc, form) => ({
  id: doc._id,
  reference: reference(doc.number),
  number: doc.number,
  status: doc.status,
  title: headline(doc, form),
  answers: doc.answers || {},
  notes: doc.notes || "",
  createdAt: doc.createdAt,
  acceptedAt: doc.acceptedAt,
  edited: Boolean(doc.editedAt),
  version: doc.version,
});

const detailView = (doc, form) => ({
  ...listItem(doc, form),
  fields: fieldsFor(doc, form),
  submitted: doc.submitted?.answers || {},
  editedAt: doc.editedAt || null,
  editedBy: doc.editedBy?.name || null,
  agreement: doc.agreement || null,
  acceptedFrom: doc.acceptedFrom || null,
  history: (doc.history || []).slice().reverse().map((entry) => ({
    at: entry.at,
    by: entry.by?.name || "",
    changes: entry.changes || [],
    status: entry.status || null,
    notes: entry.notes === true,
  })),
});

/** Adds the staff billing routes to the HR router. */
function addBillingRoutes(router, { store, logActivity, levelOf, backup }) {
  const canManage = (req) => levelOf(req.user) === "manage";
  const loadForm = async () => formOf(await store.get(FORM_ID));
  const backedUp = () => backup?.schedule();

  router.get("/billing-form", async (req, res, next) => {
    try {
      res.set("Cache-Control", "no-store").json(formEditorView(await store.get(FORM_ID)));
    } catch (error) { next(error); }
  });

  router.put("/billing-form", async (req, res, next) => {
    try {
      requireJson(req);
      const revision = req.body?.revision;
      if (!Number.isInteger(revision) || revision < 0) throw new HrError(400, "Reload the page and try again.");
      const form = normalizeBillingForm(req.body?.form);
      const doc = { ...form, updatedAt: new Date(), updatedBy: actor(req) };
      const saved = await store.save(FORM_ID, doc, revision);
      await logActivity(req, { action: "hr.billing_form_updated", module: "hr", details: { fields: form.fields.length, terms: form.terms.length, revision: saved } });
      backedUp(); // the sheet's columns follow the form's fields
      res.set("Cache-Control", "no-store").json(formEditorView({ ...doc, revision: saved }));
    } catch (error) { next(error); }
  });

  router.get("/billing/responses", async (req, res, next) => {
    try {
      const [form, responses] = await Promise.all([loadForm(), store.listResponses()]);
      res.set("Cache-Control", "no-store").json({
        responses: responses.map((doc) => listItem(doc, form)),
        fields: form.fields.map(({ id, label, type }) => ({ id, label, type })),
        publicPath: FORM_PATH,
      });
    } catch (error) { next(error); }
  });

  router.get("/billing/responses/export", async (req, res, next) => {
    try {
      const [form, responses] = await Promise.all([loadForm(), store.allResponses()]);
      const file = await responseWorkbook(responseTable(form, responses));
      await logActivity(req, { action: "hr.billing_exported", module: "hr", details: { rows: responses.length } });
      res.set({
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="billing-responses-${ist(new Date()).slice(0, 10)}.xlsx"`,
        "Cache-Control": "no-store",
      }).send(file);
    } catch (error) { next(error); }
  });

  router.get("/billing/responses/:id", async (req, res, next) => {
    try {
      const [form, doc] = await Promise.all([loadForm(), store.getResponse(req.params.id)]);
      if (!doc) throw notFound();
      res.set("Cache-Control", "no-store").json({ response: detailView(doc, form) });
    } catch (error) { next(error); }
  });

  router.patch("/billing/responses/:id", async (req, res, next) => {
    try {
      requireJson(req);
      const body = req.body || {};
      if (!Number.isInteger(body.version) || body.version < 1) throw new HrError(400, "Reload the page and try again.");
      const [form, current] = await Promise.all([loadForm(), store.getResponse(req.params.id)]);
      if (!current) throw notFound();

      const set = {};
      const entry = { at: new Date(), by: actor(req), changes: [] };
      if (body.answers !== undefined) {
        const fields = fieldsFor(current, form);
        const answers = cleanAnswers({ fields }, body.answers, { partial: true });
        const next = { ...(current.answers || {}) };
        for (const [id, value] of Object.entries(answers)) {
          const before = String(current.answers?.[id] ?? "");
          if (before === value) continue;
          next[id] = value;
          entry.changes.push({ field: id, label: fields.find((field) => field.id === id).label, from: before, to: value });
        }
        if (entry.changes.length) Object.assign(set, { answers: next, editedAt: entry.at, editedBy: entry.by });
      }
      if (body.status !== undefined && body.status !== current.status) {
        if (!STATUSES.includes(body.status)) throw new HrError(400, "Choose New or Reviewed.");
        set.status = body.status;
        entry.status = { from: current.status, to: body.status };
      }
      if (body.notes !== undefined) {
        const notes = cleanText(body.notes, "The notes", { max: NOTES_MAX, multiline: true });
        if (notes !== (current.notes || "")) {
          set.notes = notes;
          entry.notes = true;
        }
      }
      if (!Object.keys(set).length) return res.json({ response: detailView(current, form) });

      set.updatedAt = entry.at;
      const updated = await store.updateResponse(req.params.id, body.version, set, entry);
      if (!updated) throw notFound();
      await logActivity(req, {
        action: "hr.billing_response_updated", module: "hr",
        details: { reference: reference(current.number), fields: entry.changes.map((change) => change.label), status: entry.status?.to, notes: entry.notes === true || undefined },
      });
      backedUp();
      res.json({ response: detailView(updated, form) });
    } catch (error) { next(error); }
  });

  router.delete("/billing/responses/:id", async (req, res, next) => {
    try {
      if (!canManage(req)) throw new HrError(403, "Only people who can manage HR can delete responses.");
      const current = await store.getResponse(req.params.id);
      if (!current || !(await store.removeResponse(req.params.id))) throw notFound();
      await logActivity(req, { action: "hr.billing_response_deleted", module: "hr", details: { reference: reference(current.number) } });
      backedUp();
      res.status(204).end();
    } catch (error) { next(error); }
  });

  router.get("/billing/backup", async (req, res, next) => {
    try {
      if (!backup) throw new HrError(503, "The sheet backup is not available on this server.");
      res.set("Cache-Control", "no-store").json(await backup.status());
    } catch (error) { next(error); }
  });

  router.put("/billing/backup", async (req, res, next) => {
    try {
      if (!backup) throw new HrError(503, "The sheet backup is not available on this server.");
      if (!canManage(req)) throw new HrError(403, "Only people who can manage HR can change the backup sheet.");
      requireJson(req);
      const status = await backup.connect(req.body?.sheet);
      await logActivity(req, { action: "hr.billing_backup_changed", module: "hr", details: { connected: Boolean(status.sheetUrl) } });
      res.json(status);
    } catch (error) { next(error); }
  });

  router.post("/billing/backup/sync", async (req, res, next) => {
    try {
      if (!backup) throw new HrError(503, "The sheet backup is not available on this server.");
      await backup.syncNow();
      res.json(await backup.status());
    } catch (error) { next(error); }
  });

  router.get("/summary", async (req, res, next) => {
    try {
      const [newResponses, form, listed, clearedToday] = await Promise.all([store.countResponses({ status: "new" }), loadForm(), store.listResponses(),
        // Responses this person marked reviewed today, from the activity log the change writes.
        ActivityLog.countDocuments({ actor: req.user._id, action: "hr.billing_response_updated", "details.status": "reviewed", createdAt: { $gte: officeDayStart() } })]);
      // The oldest few still new, so the home can mark them reviewed in one click.
      const waiting = listed.filter((doc) => doc.status === "new").slice(-3).reverse().map((doc) => ({
        id: String(doc._id), reference: reference(doc.number), title: headline(doc, form), version: doc.version, at: doc.createdAt,
      }));
      res.set("Cache-Control", "no-store").json({ clearedToday, newResponses, waiting, canReview: ["edit", "manage"].includes(levelOf(req.user)) });
    } catch (error) { next(error); }
  });

  router.get("/notifications", async (req, res, next) => {
    try {
      const [form, recent] = await Promise.all([loadForm(), store.recentResponses(new Date(Date.now() - NOTIFY_DAYS * 86400000), 20)]);
      res.set("Cache-Control", "no-store").json({
        items: recent.filter((doc) => doc.status === "new").map((doc) => ({
          id: `hr-billing-${doc._id}`,
          module: "hr",
          title: "New billing details",
          detail: [reference(doc.number), headline(doc, form)].filter(Boolean).join(" · "),
          at: doc.createdAt,
          to: `/m/hr/billing/${doc._id}`,
        })),
      });
    } catch (error) { next(error); }
  });
}

/**
 * The website's billing form. `limit` is a rate-limit middleware for submissions
 * (middleware/rateLimit.js in server.js; tests leave it out).
 */
function publicBillingAgreement(store, { backup, limit = (req, res, next) => next(), handleError }) {
  const router = express.Router();
  router.use(express.json({ limit: "40kb" }), rejectUnsafeKeys);

  router.get("/", async (req, res, next) => {
    try {
      const doc = await store.get(FORM_ID);
      res.set("Cache-Control", "no-cache").json({ form: formOf(doc), revision: doc?.revision || 0, limits: ANSWER_LIMITS });
    } catch (error) { next(error); }
  });

  router.post("/", limit, async (req, res, next) => {
    try {
      if (!req.is("application/json")) throw new HrError(415, "Send the form as JSON.");
      const body = req.body || {};
      const doc = await store.get(FORM_ID);
      const form = formOf(doc);
      // Bots fill the hidden "website" field. They get an ordinary-looking answer and nothing is stored.
      if (typeof body.website === "string" && body.website.trim()) {
        return res.status(201).json({ reference: reference(0), acceptedAt: new Date(), thankYou: form.thankYou });
      }
      const revision = doc?.revision || 0;
      if (body.formRevision !== revision) {
        throw new HrError(409, "We updated this form while you were filling it in. Check your details and the terms again, then send it.", { form, revision });
      }
      const answers = cleanAnswers(form, body.answers);
      if (body.accepted !== true) throw new HrError(400, "Tick the box to accept the terms and the declaration.", { field: "accepted" });

      const now = new Date();
      const saved = await store.addResponse({
        status: "new",
        answers,
        submitted: { answers },
        fields: form.fields.map(({ id, label, type }) => ({ id, label, type })),
        agreementRevision: revision,
        agreement: agreementOf(form, revision),
        acceptedAt: now,
        acceptedFrom: { ip: String(req.ip || ""), userAgent: String(req.get("user-agent") || "").slice(0, 300) },
        notes: "",
        history: [],
        editedAt: null,
        editedBy: null,
        createdAt: now,
        updatedAt: now,
      });
      backup?.schedule();
      res.status(201).json({ reference: reference(saved.number), acceptedAt: now, thankYou: form.thankYou });
    } catch (error) { next(error); }
  });

  router.use((req, res) => res.status(404).json({ message: "Not found." }));
  router.use(handleError("HR (billing form)"));
  return router;
}

module.exports = { addBillingRoutes, publicBillingAgreement, FORM_ID, FORM_PATH, STATUSES, fieldsFor, headline };
