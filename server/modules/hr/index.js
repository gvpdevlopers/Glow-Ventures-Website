const express = require("express");
const { rejectUnsafeKeys } = require("../../middleware/security");
const { HrError, normalizeHiringProcess, contentOf } = require("./hiringProcess");
const billing = require("./billingRoutes");
const { addCandidateRoutes } = require("./candidates");

// HR module for Glow Hub. Mounted at /api/m/hr behind `protect` and
// requireModule("hr"), so reading needs view access and saving needs edit.
//
//   GET /hiring-process   the page as the editor shows it, with who saved it last
//   PUT /hiring-process   saves { page, revision } and returns the same shape
//   ...the Billing & Service Agreement routes in billingRoutes.js,
//   and the hiring pipeline (candidates) in candidates.js.
//
// The website reads the hiring process page and the billing form without a
// login (the public routers below): HR shares both links outside Glow Hub.

const PAGE_ID = "hiring-process";
const PUBLIC_PATH = "/hiring-process";

const editorView = (doc) => ({
  page: contentOf(doc),
  revision: doc?.revision || 0,
  updatedAt: doc?.updatedAt || null,
  updatedBy: doc?.updatedBy?.name || null,
  publicPath: PUBLIC_PATH,
});

const handleError = (label) => (error, req, res, _next) => {
  if (error instanceof HrError) return res.status(error.status).json({ ...error.extra, message: error.message });
  if (error?.type === "entity.too.large") return res.status(413).json({ message: "This is too long to save." });
  if (error?.type === "entity.parse.failed") return res.status(400).json({ message: "This could not be read. Reload and try again." });
  console.error(`${label}:`, error?.message || error);
  return res.status(500).json({ message: "Something went wrong. Try again." });
};

/**
 * @param store        see store.js
 * @param logActivity  (req, entry) => Promise, the hub activity log (utils/activity.js)
 * @param levelOf      (user) => "view" | "edit" | "manage", the person's HR level
 * @param backup       the Google Sheet backup (sheetBackup.js), or null
 */
function createHrRouter({ store, logActivity = async () => {}, levelOf = () => null, backup = null }) {
  const router = express.Router();
  router.use(express.json({ limit: "300kb" }), rejectUnsafeKeys);

  router.get("/hiring-process", async (req, res, next) => {
    try {
      res.set("Cache-Control", "no-store").json(editorView(await store.get(PAGE_ID)));
    } catch (error) { next(error); }
  });

  router.put("/hiring-process", async (req, res, next) => {
    try {
      if (!req.is("application/json")) throw new HrError(415, "Send the page as JSON.");
      const revision = req.body?.revision;
      if (!Number.isInteger(revision) || revision < 0) throw new HrError(400, "Reload the page and try again.");
      const page = normalizeHiringProcess(req.body?.page);
      const doc = { ...page, updatedAt: new Date(), updatedBy: { id: String(req.user._id), name: req.user.name || "" } };
      const saved = await store.save(PAGE_ID, doc, revision);
      await logActivity(req, { action: "hr.hiring_process_updated", module: "hr", details: { steps: page.steps.length, revision: saved } });
      res.set("Cache-Control", "no-store").json(editorView({ ...doc, revision: saved }));
    } catch (error) { next(error); }
  });

  billing.addBillingRoutes(router, { store, logActivity, levelOf, backup });
  addCandidateRoutes(router, { store, logActivity, levelOf });

  router.use((req, res) => res.status(404).json({ message: "Not found." }));
  router.use(handleError("HR"));
  return router;
}

/** GET handler for the website: the page content and when it last changed, nothing about who edited it. */
function publicHiringProcess(store) {
  const router = express.Router();
  router.get("/", async (req, res, next) => {
    try {
      const doc = await store.get(PAGE_ID);
      // Browsers check back every time, so a saved change shows on the next visit.
      res.set("Cache-Control", "no-cache").json({ page: { ...contentOf(doc), updatedAt: doc?.updatedAt || null } });
    } catch (error) { next(error); }
  });
  router.use(handleError("HR (public page)"));
  return router;
}

/** The website's Billing & Service Agreement form: see billingRoutes.js. */
const publicBillingAgreement = (store, options = {}) => billing.publicBillingAgreement(store, { ...options, handleError });

module.exports = { createHrRouter, publicHiringProcess, publicBillingAgreement, PAGE_ID, PUBLIC_PATH };
