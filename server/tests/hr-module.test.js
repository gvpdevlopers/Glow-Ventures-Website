const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const requireModule = require("../middleware/requireModule");
const { getModule } = require("../modules/registry");
const { effectiveModules, moduleLevel } = require("../utils/moduleAccess");
const { createHrRouter, publicHiringProcess, publicBillingAgreement } = require("../modules/hr");
const { createMemoryStore, createMongoStore } = require("../modules/hr/store");
const { DEFAULT_HIRING_PROCESS, LIMITS, normalizeHiringProcess, contentOf } = require("../modules/hr/hiringProcess");
const { DEFAULT_BILLING_FORM, normalizeBillingForm, formOf, cleanAnswers } = require("../modules/hr/billingForm");
const { responseTable } = require("../modules/hr/responseTable");
const { createSheetBackup, sheetIdFrom } = require("../modules/hr/sheetBackup");
const ActivityLog = require("../models/ActivityLog");

const person = (id, name, level, extra = {}) => ({ _id: id, name, role: "employee", modules: level ? [{ key: "hr", level }] : [], ...extra });
const hrEditor = person("h1", "Priya Desai", "edit");
const hrManager = person("m1", "Anita Rao", "manage");
const viewer = person("v1", "Meera Iyer", "view");
const outsider = person("o1", "Content Only", null, { modules: [{ key: "content", level: "edit" }] });
const owner = { _id: "own1", name: "Owner", role: "admin", isOwner: true };

const copyOfDefault = () => structuredClone(contentOf(null));
const SHEET = "https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-xyz/edit#gid=0";

// A stand-in for the Google Sheets API that records what was written.
const fakeGoogle = ({ fail = null, account = "glow-hub@glow-project.iam.gserviceaccount.com" } = {}) => {
  const state = { tabs: [{ properties: { sheetId: 0, title: "Sheet1", gridProperties: { rowCount: 1000, columnCount: 26 } } }], values: null, writes: 0, failure: fail };
  const sheets = {
    spreadsheets: {
      async get() {
        if (state.failure) throw state.failure;
        return { data: { sheets: structuredClone(state.tabs) } };
      },
      async batchUpdate({ requestBody }) {
        return { data: { replies: requestBody.requests.map((request) => {
          if (request.addSheet) {
            const properties = { sheetId: 7, ...structuredClone(request.addSheet.properties) };
            state.tabs.push({ properties });
            return { addSheet: { properties } };
          }
          if (request.updateSheetProperties) {
            const { sheetId, gridProperties } = request.updateSheetProperties.properties;
            Object.assign(state.tabs.find((tab) => tab.properties.sheetId === sheetId).properties.gridProperties, gridProperties);
          }
          return {};
        }) } };
      },
      values: {
        async update({ range, valueInputOption, requestBody }) {
          assert.equal(range, "'Billing responses'!A1");
          assert.equal(valueInputOption, "RAW");
          state.values = requestBody.values;
          state.writes += 1;
          return { data: {} };
        },
      },
    },
  };
  return { state, google: { sheets: async () => sheets, account: async () => account } };
};

// The chain server.js mounts, with a fake signed-in person instead of `protect`.
const buildApp = async (user, store = createMemoryStore(), { backup = null } = {}) => {
  const logged = [];
  const app = express();
  app.set("trust proxy", "loopback");
  app.use("/api/m/hr/public/hiring-process", publicHiringProcess(store));
  app.use("/api/m/hr/public/billing-agreement", publicBillingAgreement(store, { backup }));
  app.use("/api/m/hr", (req, res, next) => { req.user = user; next(); }, requireModule("hr"),
    createHrRouter({ store, backup, levelOf: (who) => moduleLevel(who, "hr"), logActivity: async (req, entry) => { logged.push({ actor: req.user.name, ...entry }); } }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}/api/m/hr`;
  const get = (path) => fetch(base + path);
  const send = (method, path, body) => fetch(base + path, { method, headers: { "content-type": "application/json", "user-agent": "HR test" }, body: JSON.stringify(body) });
  const putRaw = (body) => fetch(`${base}/hiring-process`, { method: "PUT", headers: { "content-type": "application/json" }, body });
  const put = (body) => putRaw(JSON.stringify(body));
  return { get, send, put, putRaw, store, logged, close: () => new Promise((resolve) => { server.closeAllConnections?.(); server.close(resolve); }) };
};

const GOOD_ANSWERS = Object.freeze({
  company: "Skyline Developers LLP",
  representative: "Rohan Mehta",
  phone: "+91 98765 43210",
  email: "accounts@skyline.example",
  address: "4th floor, Sapphire House\nCG Road, Ahmedabad 380009",
  tax_id: "24abcde1234f1z5",
  project: "Skyline Heights",
});

const submit = (app, overrides = {}) => app.send("POST", "/public/billing-agreement", { answers: { ...GOOD_ANSWERS }, accepted: true, formRevision: 0, ...overrides });

test("HR is an active module that owners open without being ticked", () => {
  const hr = getModule("hr");
  assert.equal(hr.status, "active");
  assert.equal(hr.dbEnv, "MONGODB_URI_HR");
  assert.equal(hr.paths.staff, "/m/hr");
  assert.deepEqual(effectiveModules(owner).find((entry) => entry.key === "hr"), { key: "hr", level: "manage" });
  assert.equal(effectiveModules(outsider).some((entry) => entry.key === "hr"), false);
});

test("the first version holds HR's six steps and passes its own rules", () => {
  const page = normalizeHiringProcess(copyOfDefault());
  assert.deepEqual(page, contentOf(null));
  assert.equal(page.steps.length, 6);
  assert.equal(page.steps[2].points.length, 3);
  assert.equal(page.steps[1].note.label, "Attendance policy");
  assert.match(page.steps[4].note.text, /immediate rejection/);
  assert.ok(Object.isFrozen(DEFAULT_HIRING_PROCESS.steps[0].points[0]));
});

test("saved pages are plain, trimmed text with only the known fields", () => {
  const input = copyOfDefault();
  input.title = "  Hiring\u0007 &\n interview   process ";
  input.intro = "First line.  \r\n\r\n\r\n\r\nSecond\u202E line.";
  input.steps[0].points[0] = { label: " Channel\treview ", text: "Read   by HR.", extra: "dropped" };
  input.steps[0].note = { label: "", text: "   " };
  input.steps[1].note = { label: "", text: "Arrive on time." };
  input.isAdmin = true;
  const page = normalizeHiringProcess(input);
  assert.equal(page.title, "Hiring & interview process");
  assert.equal(page.intro, "First line.\n\nSecond line.");
  assert.deepEqual(page.steps[0].points[0], { label: "Channel review", text: "Read by HR." });
  assert.equal(page.steps[0].note, null);
  assert.deepEqual(page.steps[1].note, { label: "", text: "Arrive on time." });
  assert.equal("isAdmin" in page, false);
});

test("pages that are empty, too long or in the wrong shape are refused with a plain message", () => {
  const broken = (change) => { const page = copyOfDefault(); change(page); return () => normalizeHiringProcess(page); };
  assert.throws(broken((page) => { page.title = "   "; }), /page title can't be empty/);
  assert.throws(broken((page) => { page.steps = []; }), /at least one step/);
  assert.throws(broken((page) => { page.steps[1].title = ""; }), /Step 2 title can't be empty/);
  assert.throws(broken((page) => { page.steps[0].points[1].text = ""; }), /Step 1, point 2 text can't be empty/);
  assert.throws(broken((page) => { page.steps[3] = { title: "Only a title", intro: "", points: [], note: null }; }), /Step 4 needs some text/);
  assert.throws(broken((page) => { page.steps[0].points[0].text = "x".repeat(LIMITS.pointText + 1); }), /at most 800 characters/);
  assert.throws(broken((page) => { page.steps = Array.from({ length: LIMITS.steps + 1 }, () => page.steps[0]); }), /Steps: at most 12/);
  assert.throws(broken((page) => { page.steps[0].points = "not a list"; }), /must be a list/);
  assert.throws(broken((page) => { page.intro = 42; }), /must be text/);
  assert.throws(() => normalizeHiringProcess(null), /not in the right format/);
});

test("people with view access read the page; only edit access saves it", async (t) => {
  const asViewer = await buildApp(viewer);
  t.after(asViewer.close);
  const read = await asViewer.get("/hiring-process");
  assert.equal(read.status, 200);
  const body = await read.json();
  assert.equal(body.revision, 0);
  assert.equal(body.updatedBy, null);
  assert.equal(body.publicPath, "/hiring-process");
  assert.equal(body.page.steps.length, 6);
  assert.equal((await asViewer.put({ page: body.page, revision: 0 })).status, 403);

  const asOutsider = await buildApp(outsider);
  t.after(asOutsider.close);
  assert.equal((await asOutsider.get("/hiring-process")).status, 403);
});

test("a save goes live on the public page, records who saved it and refuses stale copies", async (t) => {
  const app = await buildApp(hrEditor);
  t.after(app.close);
  const { page } = await (await app.get("/hiring-process")).json();
  page.steps[3].points[0].text = "Every interviewed candidate hears back by email and WhatsApp.";

  const saved = await app.put({ page, revision: 0 });
  assert.equal(saved.status, 200);
  const savedBody = await saved.json();
  assert.equal(savedBody.revision, 1);
  assert.equal(savedBody.updatedBy, "Priya Desai");
  assert.deepEqual(app.logged, [{ actor: "Priya Desai", action: "hr.hiring_process_updated", module: "hr", details: { steps: 6, revision: 1 } }]);

  const live = await app.get("/public/hiring-process");
  assert.equal(live.status, 200);
  assert.equal(live.headers.get("cache-control"), "no-cache");
  const livePage = (await live.json()).page;
  assert.equal(livePage.steps[3].points[0].text, "Every interviewed candidate hears back by email and WhatsApp.");
  assert.ok(livePage.updatedAt);
  assert.equal(JSON.stringify(livePage).includes("Priya"), false);

  // Someone still editing the first version cannot overwrite the new one.
  const stale = await app.put({ page, revision: 0 });
  assert.equal(stale.status, 409);
  assert.match((await stale.json()).message, /Someone else saved/);
  assert.equal((await app.put({ page, revision: 1 })).status, 200);
});

test("bad saves get a clear answer and change nothing", async (t) => {
  const app = await buildApp(hrEditor);
  t.after(app.close);
  const { page } = await (await app.get("/hiring-process")).json();
  const empty = await app.put({ page: { ...page, title: "" }, revision: 0 });
  assert.equal(empty.status, 400);
  assert.match((await empty.json()).message, /title can't be empty/);
  assert.equal((await app.put({ page, revision: "1" })).status, 400);
  const unsafe = await app.putRaw(`{"revision":0,"page":${JSON.stringify(page)},"__proto__":{"polluted":true}}`);
  assert.equal(unsafe.status, 400);
  assert.equal(({}).polluted, undefined);
  assert.equal(app.store.data.size, 0);
});

test("the public page shows the first version until HR saves one", async (t) => {
  const app = await buildApp(outsider);
  t.after(app.close);
  const response = await app.get("/public/hiring-process");
  assert.equal(response.status, 200);
  const { page } = await response.json();
  assert.equal(page.title, "Hiring & interview process");
  assert.equal(page.updatedAt, null);
  assert.equal(page.steps.length, 6);
});

// ---- Billing & Service Agreement ----

test("the billing form starts with HR's seven questions and sixteen terms", () => {
  const form = normalizeBillingForm(structuredClone(formOf(null)));
  assert.deepEqual(form, formOf(null));
  assert.deepEqual(form.fields.map((field) => field.id), ["company", "representative", "phone", "email", "address", "tax_id", "project"]);
  assert.ok(form.fields.every((field) => field.required));
  assert.equal(form.terms.length, 16);
  assert.equal(form.terms[0].title, "Package & scope of work");
  assert.equal(JSON.stringify(form).includes("cyclemake"), false);
  assert.match(form.declaration, /electronic acceptance/);
  assert.ok(Object.isFrozen(DEFAULT_BILLING_FORM.fields[0]));
});

test("forms with missing, repeated or broken fields are refused with a plain message", () => {
  const broken = (change) => { const form = structuredClone(formOf(null)); change(form); return () => normalizeBillingForm(form); };
  assert.throws(broken((form) => { form.fields = []; }), /at least one field/);
  assert.throws(broken((form) => { form.terms = []; }), /at least one term/);
  assert.throws(broken((form) => { form.fields[1].id = "company"; }), /same id/);
  assert.throws(broken((form) => { form.fields[0].id = "Bad id"; }), /no valid id/);
  assert.throws(broken((form) => { form.fields[0].type = "script"; }), /what kind of answer/);
  assert.throws(broken((form) => { form.fields[0].label = " "; }), /Field 1 question can't be empty/);
  assert.throws(broken((form) => { form.fields[0] = { ...form.fields[0], type: "select", options: ["Only one"] }; }), /at least 2 choices/);
  assert.throws(broken((form) => { form.fields[0] = { ...form.fields[0], type: "select", options: ["Yes", "yes"] }; }), /each choice must be different/);
  assert.throws(broken((form) => { form.terms[2].body = ""; }), /Term 3 text can't be empty/);
  assert.throws(broken((form) => { form.consent = ""; }), /checkbox text can't be empty/);
  const extra = structuredClone(formOf(null));
  extra.fields[0].isAdmin = true;
  extra.fields[1].options = ["kept out"];
  const clean = normalizeBillingForm(extra);
  assert.equal("isAdmin" in clean.fields[0], false);
  assert.deepEqual(clean.fields[1].options, []);
});

test("answers are checked for their kind and point at the field to fix", () => {
  const form = formOf(null);
  const answers = cleanAnswers(form, { ...GOOD_ANSWERS, tax_id: " 24abcde 1234f1z5 ", address: "Line one  \r\n\r\n\r\nLine two" });
  assert.equal(answers.tax_id, "24ABCDE1234F1Z5");
  assert.equal(answers.address, "Line one\n\nLine two");
  assert.equal(cleanAnswers(form, { ...GOOD_ANSWERS, tax_id: "abcde1234f" }).tax_id, "ABCDE1234F");
  const fails = (change, field, pattern) => assert.throws(() => cleanAnswers(form, { ...GOOD_ANSWERS, ...change }), (error) => {
    assert.equal(error.status, 400);
    assert.equal(error.extra.field, field);
    assert.match(error.message, pattern);
    return true;
  });
  fails({ email: "accounts@skyline" }, "email", /valid email/);
  fails({ phone: "12345" }, "phone", /valid phone/);
  fails({ phone: "call me" }, "phone", /valid phone/);
  fails({ tax_id: "24ABCDE1234F1Y5" }, "tax_id", /GSTIN/);
  fails({ company: "   " }, "company", /Please fill in “Company \/ firm name”/);
  fails({ project: 42 }, "project", /must be text/);
  fails({ representative: "x".repeat(301) }, "representative", /at most 300/);
  const custom = { fields: [
    { id: "visit", label: "Site visit date", type: "date", required: false, options: [] },
    { id: "plan", label: "Package", type: "select", required: true, options: ["Silver", "Gold"] },
  ] };
  assert.deepEqual(cleanAnswers(custom, { visit: "", plan: "Gold" }), { visit: "", plan: "Gold" });
  assert.throws(() => cleanAnswers(custom, { visit: "2026-02-30", plan: "Gold" }), /must be a date/);
  assert.throws(() => cleanAnswers(custom, { plan: "Platinum" }), /Choose one of the options/);
  // Staff edits check only what was sent, and may leave optional answers empty.
  assert.deepEqual(cleanAnswers(form, { phone: "+91 90000 00000" }, { partial: true }), { phone: "+91 90000 00000" });
});

test("a client's submission is stored with what they accepted and gets a reference", async (t) => {
  const app = await buildApp(viewer);
  t.after(app.close);
  const page = await app.get("/public/billing-agreement");
  assert.equal(page.status, 200);
  assert.equal(page.headers.get("cache-control"), "no-cache");
  const { form, revision } = await page.json();
  assert.equal(revision, 0);
  assert.equal(form.terms.length, 16);

  const notAccepted = await submit(app, { accepted: false });
  assert.equal(notAccepted.status, 400);
  assert.equal((await notAccepted.json()).field, "accepted");
  const badEmail = await submit(app, { answers: { ...GOOD_ANSWERS, email: "nope" } });
  assert.equal(badEmail.status, 400);
  assert.deepEqual(await badEmail.json(), { field: "email", message: "Enter a valid email address, like name@company.com." });
  assert.equal(app.store.responses.size, 0);

  const sent = await submit(app);
  assert.equal(sent.status, 201);
  const receipt = await sent.json();
  assert.equal(receipt.reference, "BA-0001");
  assert.match(receipt.thankYou, /Thank you/);
  const [stored] = app.store.responses.values();
  assert.equal(stored.status, "new");
  assert.equal(stored.answers.tax_id, "24ABCDE1234F1Z5");
  assert.deepEqual(stored.submitted.answers, stored.answers);
  assert.equal(stored.agreement.terms.length, 16);
  assert.match(stored.agreement.consent, /agree to all the Terms/);
  assert.equal(stored.acceptedFrom.userAgent, "HR test");
  assert.ok(stored.acceptedFrom.ip);
  assert.equal((await (await submit(app)).json()).reference, "BA-0002");

  // Bots that fill the hidden field get an ordinary answer and nothing is kept.
  assert.equal((await submit(app, { website: "http://spam.example" })).status, 201);
  assert.equal(app.store.responses.size, 2);
});

test("a form changed while the client was filling it in is sent back to check again", async (t) => {
  const app = await buildApp(hrEditor);
  t.after(app.close);
  const { form } = await (await app.get("/billing-form")).json();
  form.fields.push({ id: "f_plan", label: "Package", help: "", type: "select", required: true, options: ["Silver", "Gold"] });
  form.terms[0].body = "Scope as agreed in writing.";
  const saved = await app.send("PUT", "/billing-form", { form, revision: 0 });
  assert.equal(saved.status, 200);
  assert.equal((await saved.json()).revision, 1);
  assert.equal(app.logged.at(-1).action, "hr.billing_form_updated");

  const stale = await submit(app);
  assert.equal(stale.status, 409);
  const answer = await stale.json();
  assert.match(answer.message, /updated this form/);
  assert.equal(answer.revision, 1);
  assert.equal(answer.form.fields.at(-1).label, "Package");
  const missing = await submit(app, { formRevision: 1 });
  assert.equal(missing.status, 400);
  assert.equal((await missing.json()).field, "f_plan");
  const sent = await submit(app, { formRevision: 1, answers: { ...GOOD_ANSWERS, f_plan: "Gold" } });
  assert.equal(sent.status, 201);
  const [stored] = app.store.responses.values();
  assert.equal(stored.agreementRevision, 1);
  assert.equal(stored.agreement.terms[0].body, "Scope as agreed in writing.");
  assert.equal(stored.fields.at(-1).id, "f_plan");
});

test("staff see responses, edit them with a history, and only managers delete", async (t) => {
  const store = createMemoryStore();
  const asEditor = await buildApp(hrEditor, store);
  t.after(asEditor.close);
  await submit(asEditor);

  const list = await (await asEditor.get("/billing/responses")).json();
  assert.equal(list.responses.length, 1);
  assert.equal(list.publicPath, "/billing-agreement");
  assert.equal(list.fields.length, 7);
  const [item] = list.responses;
  assert.equal(item.reference, "BA-0001");
  assert.equal(item.title, "Skyline Developers LLP");
  assert.equal("agreement" in item, false);
  assert.equal("acceptedFrom" in item, false);

  const detail = (await (await asEditor.get(`/billing/responses/${item.id}`)).json()).response;
  assert.equal(detail.agreement.terms.length, 16);
  assert.equal(detail.fields.length, 7);
  assert.equal(detail.history.length, 0);

  const edited = await asEditor.send("PATCH", `/billing/responses/${item.id}`, { version: detail.version, answers: { phone: "+91 90000 11111", email: "accounts@skyline.example" }, status: "reviewed", notes: "GST checked." });
  assert.equal(edited.status, 200);
  const after = (await edited.json()).response;
  assert.equal(after.answers.phone, "+91 90000 11111");
  assert.equal(after.submitted.phone, "+91 98765 43210");
  assert.equal(after.status, "reviewed");
  assert.equal(after.notes, "GST checked.");
  assert.equal(after.edited, true);
  assert.equal(after.editedBy, "Priya Desai");
  assert.deepEqual(after.history[0].changes, [{ field: "phone", label: "Contact number", from: "+91 98765 43210", to: "+91 90000 11111" }]);
  assert.deepEqual(after.history[0].status, { from: "new", to: "reviewed" });
  assert.equal(after.history[0].notes, true);
  assert.deepEqual(asEditor.logged.at(-1).details, { reference: "BA-0001", fields: ["Contact number"], status: "reviewed", notes: true });

  const stale = await asEditor.send("PATCH", `/billing/responses/${item.id}`, { version: detail.version, status: "new" });
  assert.equal(stale.status, 409);
  const wrong = await asEditor.send("PATCH", `/billing/responses/${item.id}`, { version: after.version, answers: { email: "bad" } });
  assert.equal(wrong.status, 400);
  assert.equal((await wrong.json()).field, "email");

  const asViewer = await buildApp(viewer, store);
  t.after(asViewer.close);
  assert.equal((await asViewer.get(`/billing/responses/${item.id}`)).status, 200);
  assert.equal((await asViewer.send("PATCH", `/billing/responses/${item.id}`, { version: after.version, status: "new" })).status, 403);
  assert.equal((await asViewer.send("DELETE", `/billing/responses/${item.id}`)).status, 403);

  const refused = await asEditor.send("DELETE", `/billing/responses/${item.id}`);
  assert.equal(refused.status, 403);
  assert.match((await refused.json()).message, /manage HR/);
  const asManager = await buildApp(hrManager, store);
  t.after(asManager.close);
  assert.equal((await asManager.send("DELETE", `/billing/responses/${item.id}`)).status, 204);
  assert.equal(asManager.logged.at(-1).action, "hr.billing_response_deleted");
  assert.equal((await asManager.get(`/billing/responses/${item.id}`)).status, 404);
  assert.equal((await asManager.get("/billing/responses/not-an-id")).status, 404);
});

test("the hub home and the bell hear about new responses", async (t) => {
  // The summary also counts what this person reviewed today from the activity log; there is no database here.
  t.mock.method(ActivityLog, "countDocuments", async () => 0);
  const app = await buildApp(hrEditor);
  t.after(app.close);
  await submit(app);
  await submit(app, { answers: { ...GOOD_ANSWERS, company: "Riverfront Homes" } });
  const summary = await (await app.get("/summary")).json();
  assert.equal(summary.newResponses, 2);
  assert.equal(summary.clearedToday, 0);
  assert.equal(summary.canReview, true);
  // Oldest first, with what the home needs to mark each one reviewed.
  assert.deepEqual(summary.waiting.map(({ reference, title, version }) => ({ reference, title, version })),
    [{ reference: "BA-0001", title: "Skyline Developers LLP", version: 1 }, { reference: "BA-0002", title: "Riverfront Homes", version: 1 }]);
  const { items } = await (await app.get("/notifications")).json();
  assert.equal(items.length, 2);
  assert.equal(items[0].module, "hr");
  assert.equal(items[0].detail, "BA-0002 · Riverfront Homes");
  assert.match(items[0].to, /^\/m\/hr\/billing\/[a-f0-9]{24}$/);
});

test("the Excel download and the sheet share one table, removed fields included", async (t) => {
  const app = await buildApp(hrEditor);
  t.after(app.close);
  await submit(app);
  const { form } = await (await app.get("/billing-form")).json();
  form.fields = form.fields.filter((field) => field.id !== "project");
  assert.equal((await app.send("PUT", "/billing-form", { form, revision: 0 })).status, 200);
  await submit(app, { formRevision: 1 });

  const responses = await app.store.allResponses();
  const [header, first, second] = responseTable(formOf(app.store.data.get("billing-form")), responses);
  assert.deepEqual(header.slice(0, 4), ["Reference", "Submitted (IST)", "Status", "Company / firm name"]);
  assert.ok(header.includes("Real estate project name (removed from the form)"));
  assert.equal(first[header.indexOf("Real estate project name (removed from the form)")], "Skyline Heights");
  assert.equal(second[header.indexOf("Real estate project name (removed from the form)")], "");
  assert.match(first[1], /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);

  // An edited response names the person who edited it, not "[object Object]".
  const [edited] = (await (await app.get("/billing/responses")).json()).responses;
  assert.equal((await app.send("PATCH", `/billing/responses/${edited.id}`, { version: edited.version, notes: "Checked." })).status, 200);
  assert.equal((await app.send("PATCH", `/billing/responses/${edited.id}`, { version: edited.version + 1, answers: { phone: "+91 90000 22222" } })).status, 200);
  const table = responseTable(formOf(app.store.data.get("billing-form")), await app.store.allResponses());
  const editedRow = table.find((row) => row[0] === edited.reference);
  assert.equal(editedRow[table[0].indexOf("Last edited by")], "Priya Desai");
  assert.ok(!table.flat().some((value) => String(value).includes("[object")));

  const file = await app.get("/billing/responses/export");
  assert.equal(file.status, 200);
  assert.match(file.headers.get("content-type"), /spreadsheetml/);
  assert.match(file.headers.get("content-disposition"), /billing-responses-\d{4}-\d{2}-\d{2}\.xlsx/);
  const ExcelJS = require("exceljs");
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(Buffer.from(await file.arrayBuffer()));
  const sheet = book.getWorksheet("Billing responses");
  assert.equal(sheet.rowCount, 3);
  assert.equal(sheet.getCell("A2").value, "BA-0001");
  assert.equal(app.logged.at(-1).action, "hr.billing_exported");
});

test("the sheet backup connects to a shared sheet and follows every change", async (t) => {
  assert.equal(sheetIdFrom(SHEET), "1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-xyz");
  assert.equal(sheetIdFrom("https://evil.example/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit"), null);
  const store = createMemoryStore();
  const fake = fakeGoogle();
  const backup = createSheetBackup({ store, google: fake.google, delayMs: 0, log: { error() {} } });
  const asManager = await buildApp(hrManager, store, { backup });
  t.after(asManager.close);
  await submit(asManager);

  const before = await (await asManager.get("/billing/backup")).json();
  assert.equal(before.sheetUrl, null);
  assert.equal(before.account, "glow-hub@glow-project.iam.gserviceaccount.com");
  const badLink = await asManager.send("PUT", "/billing/backup", { sheet: "not a link" });
  assert.equal(badLink.status, 400);
  assert.equal((await badLink.json()).field, "sheet");

  const asEditor = await buildApp(hrEditor, store, { backup });
  t.after(asEditor.close);
  assert.equal((await asEditor.send("PUT", "/billing/backup", { sheet: SHEET })).status, 403);

  const connected = await asManager.send("PUT", "/billing/backup", { sheet: SHEET });
  assert.equal(connected.status, 200);
  const status = await connected.json();
  assert.match(status.sheetUrl, /\/d\/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-xyz\/edit$/);
  assert.equal(status.rows, 1);
  assert.equal(status.lastError, null);
  assert.equal(fake.state.values.length, 2);
  assert.equal(fake.state.values[1][0], "BA-0001");
  const tab = fake.state.tabs.find((entry) => entry.properties.title === "Billing responses").properties;
  assert.deepEqual([tab.gridProperties.rowCount, tab.gridProperties.columnCount], [2, fake.state.values[0].length]);

  // A new response is copied over without anyone pressing a button.
  await submit(asManager);
  await backup.idle();
  assert.equal(fake.state.values.length, 3);
  assert.equal(tab.gridProperties.rowCount, 3);

  // Losing access is reported in words HR can act on.
  fake.state.failure = Object.assign(new Error("The caller does not have permission"), { code: 403 });
  const failed = await asEditor.send("POST", "/billing/backup/sync", {});
  assert.equal(failed.status, 502);
  assert.match((await failed.json()).message, /Share it with glow-hub@glow-project\.iam\.gserviceaccount\.com as an Editor/);
  assert.match((await (await asEditor.get("/billing/backup")).json()).lastError, /Share it with/);
  fake.state.failure = null;
  const synced = await (await asEditor.send("POST", "/billing/backup/sync", {})).json();
  assert.equal(synced.lastError, null);
  assert.equal(synced.rows, 2);

  const disconnected = await (await asManager.send("PUT", "/billing/backup", { sheet: "" })).json();
  assert.equal(disconnected.sheetUrl, null);
  assert.equal((await asEditor.send("POST", "/billing/backup/sync", {})).status, 400);
});

test("without its own database, HR says it is not set up instead of using another one", async (t) => {
  const app = await buildApp(hrEditor, createMongoStore(() => null));
  t.after(app.close);
  for (const path of ["/billing/responses", "/hiring-process", "/public/billing-agreement", "/public/hiring-process"]) {
    const response = await app.get(path);
    assert.equal(response.status, 503, path);
    assert.match((await response.json()).message, /MONGODB_URI_HR/);
  }
});

test("candidates: edit adds and moves them through stages, with a timeline; view only reads", async (t) => {
  const store = createMemoryStore();
  const editor = await buildApp(hrEditor, store);
  const reader = await buildApp(viewer, store);
  const manager = await buildApp(hrManager, store);
  t.after(() => Promise.all([editor.close(), reader.close(), manager.close()]));

  let res = await editor.send("POST", "/candidates", { name: "  Aarav   Sharma ", role: "Content Writer", email: "Aarav@Example.com" });
  assert.equal(res.status, 201);
  let { candidate } = await res.json();
  assert.equal(candidate.name, "Aarav Sharma");
  assert.equal(candidate.email, "aarav@example.com");
  assert.equal(candidate.stage, "screening");
  assert.equal(candidate.history[0].kind, "added");

  assert.equal((await reader.send("POST", "/candidates", { name: "X", role: "Y" })).status, 403);
  assert.equal((await editor.send("POST", "/candidates", { name: "", role: "Y" })).status, 400);
  assert.equal((await editor.send("POST", "/candidates", { name: "X", role: "Y", email: "nope" })).status, 400);
  assert.equal((await editor.send("POST", "/candidates", { name: "X", role: "Y", stage: "maybe" })).status, 400);

  res = await editor.send("PATCH", `/candidates/${candidate.id}`, { version: 1, stage: "interview", nextStep: "Panel interview", nextAt: "2027-01-30T09:30:00.000Z" });
  assert.equal(res.status, 200);
  ({ candidate } = await res.json());
  assert.equal(candidate.stage, "interview");
  assert.equal(candidate.history[0].kind, "stage");
  assert.equal(candidate.history[0].from, "screening");
  assert.equal(candidate.history[0].by.name, "Priya Desai");
  assert.equal(new Date(candidate.nextAt).toISOString(), "2027-01-30T09:30:00.000Z");

  // A stale copy is refused.
  assert.equal((await editor.send("PATCH", `/candidates/${candidate.id}`, { version: 1, notes: "late" })).status, 409);

  res = await reader.get("/candidates");
  const list = await res.json();
  assert.equal(list.candidates.length, 1);
  assert.equal(list.counts.all, 1);
  assert.equal(list.counts.interview, 1);
  assert.ok(!JSON.stringify(editor.logged).includes("Aarav"), "the activity log leaves out candidate names");

  assert.equal((await editor.send("DELETE", `/candidates/${candidate.id}`)).status, 403);
  assert.equal((await manager.send("DELETE", `/candidates/${candidate.id}`)).status, 204);
  assert.equal((await reader.get("/candidates").then((r) => r.json())).candidates.length, 0);
});
