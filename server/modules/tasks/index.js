const express = require("express");
const { mongo } = require("mongoose");
const { rejectUnsafeKeys } = require("../../middleware/security");
const R = require("./rules");
const { officeDayStart } = require("../../utils/officeDay");

const { ObjectId } = mongo;

// Team Tasks for Glow Hub. Mounted at /api/m/tasks behind `protect` and
// requireModule("tasks", "view"): everyone with the module sends their own reports,
// so the level checks for each action live here (see rules.js for who may do what).
//
//   GET    /bootstrap                     me, people, settings, my schedule, report questions
//   GET    /tasks  POST /tasks            list (scope, status, person, label, q) and create
//   GET    /tasks/:id  PATCH  DELETE      one task; PATCH carries the version it was loaded at
//   POST   /tasks/:id/comments            a comment in the task's thread
//   GET    /day?date&user                 a person's reports for a day, with their open tasks
//   PUT    /reports/:date/:slot           send or edit my report
//   GET    /reports?from&to&user          reports in a date range
//   POST   /reports/:id/comments          a lead's feedback, or the author's reply
//   GET    /team?date                     leads: everyone's reports and work for a day
//   POST   /nudges                        leads: remind someone to send a report
//   GET    /schedules  PUT /schedules/:userId   report schedules (manage to change)
//   GET    /settings   PUT /settings      grace and reminder minutes (manage to change)
//   GET    /days?month  POST /days  DELETE /days/:id   leave, half days and holidays
//   GET    /month?month                   month-end numbers and reviews
//   PUT    /month/:month/reviews/:userId  manage: the month-end review
//   PUT    /month/:month/self             my own note on my month
//   GET    /month/:month/export           leads: the month as a CSV file
//   GET    /summary, /notifications       for the hub home and the bell

const UPDATES_KEPT = 300;
const LIST_LIMIT = 500;
const REPORT_EDIT_DAYS = 3;
const NOTIFY_DAYS = 7;

const handleError = (error, req, res, _next) => {
  if (error instanceof R.TaskError) return res.status(error.status).json({ ...error.extra, message: error.message });
  if (error?.type === "entity.too.large") return res.status(413).json({ message: "This is too long to save." });
  if (error?.type === "entity.parse.failed") return res.status(400).json({ message: "This could not be read. Reload and try again." });
  console.error("Team Tasks:", error?.message || error);
  return res.status(500).json({ message: "Something went wrong. Try again." });
};

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
const notFound = () => new R.TaskError(404, "This task no longer exists. It may have been deleted.");
const forbidden = (message = "You don't have access to this.") => new R.TaskError(403, message);
const conflict = () => new R.TaskError(409, "Someone else changed this task while you were editing. Reload to see their changes, then make yours again.");
const shortId = () => new ObjectId().toHexString();
const label = (task) => `T-${task.number}`;
const csvCell = (value) => {
  let cell = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  return /[",\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell;
};

/** Whether a reminder has been answered: its report was sent, or, for one without a slot, nothing is waiting that day. */
const answered = (nudge, sentReports, board) => (nudge.slot
  ? sentReports.some((report) => report.date === nudge.date && report.slot === nudge.slot)
  : Boolean(board) && !board.slots.some((slot) => slot.state === "due" || slot.state === "missed"));

/**
 * @param store        see store.js
 * @param listPeople   () => Promise<users> (hub accounts that may have Team Tasks)
 * @param levelOf      (user) => "view" | "edit" | "manage" | null, the person's Team Tasks level
 * @param logActivity  (req, entry) => Promise, the hub activity log
 * @param now          () => Date, for tests
 */
function createTasksRouter({ store, listPeople, levelOf, logActivity = async () => {}, now = () => new Date() }) {
  const router = express.Router();
  router.use(express.json({ limit: "200kb" }), rejectUnsafeKeys);

  const me = (req) => ({ id: R.idOf(req.user), name: req.user.name || req.user.username || "" });
  const level = (req) => levelOf(req.user);
  const isLead = (req) => R.atLeast(level(req), "edit");
  const isManager = (req) => R.atLeast(level(req), "manage");
  const requireLead = (req) => { if (!isLead(req)) throw forbidden("You need Can edit access to Tasks to see this."); };
  const requireManager = (req) => { if (!isManager(req)) throw forbidden("Only people who can manage Tasks can change this."); };

  const people = async () => (await listPeople())
    .map((user) => ({ id: R.idOf(user), name: user.name || user.username || "Someone", level: levelOf(user) }))
    .filter((person) => person.level)
    .sort((a, b) => a.name.localeCompare(b.name));

  const settingsOf = async (meta) => ({ ...R.DEFAULT_SETTINGS, ...((await meta.findOne({ _id: "settings" })) || {}), _id: undefined });

  const taskView = (task, req) => {
    const rights = R.taskRights(task, req.user, level(req));
    const at = now();
    return {
      ...task, _id: String(task._id), label: label(task), rights,
      canDelete: R.canDeleteTask(task, req.user, level(req)),
      overdue: R.isOverdue(task, at),
      checklistDone: (task.checklist || []).filter((item) => item.done).length,
      updates: undefined, comments: (task.updates || []).filter((entry) => entry.kind === "comment").length,
    };
  };

  const loadTask = async (items, id, req) => {
    if (!R.isObjectId(id)) throw notFound();
    const task = await items.findOne({ _id: new ObjectId(id) });
    if (!task || !R.canSeeTask(task, req.user, level(req))) throw notFound();
    return task;
  };

  const resolveAssignees = (ids, team) => ids.map((id) => {
    const person = team.find((entry) => entry.id === id);
    if (!person) throw new R.TaskError(400, "One of the chosen people no longer has Tasks. Choose again.");
    return { id: person.id, name: person.name };
  });

  /** Moves a task to a new status, finishing or reopening it, and starts the next copy of a repeating task. */
  async function changeStatus({ items, task, status, by, note = "", extra = {}, version = null }) {
    const at = now();
    const set = { ...extra, status, updatedAt: at };
    if (status === "done" && task.status !== "done") set.completedAt = at;
    if (status !== "done" && task.status === "done") set.completedAt = null;
    if (status !== "blocked" && !Object.hasOwn(extra, "blockedReason")) set.blockedReason = "";
    const entry = { id: shortId(), kind: "status", by, at, from: task.status, to: status, text: note };
    const filter = version == null ? { _id: task._id } : { _id: task._id, version };
    const result = await items.updateOne(filter, { $set: set, $inc: { version: 1 }, $push: { updates: { $each: [entry], $slice: -UPDATES_KEPT } } });
    if (!result.matchedCount) throw conflict();
    if (status === "done" && task.status !== "done" && task.repeat && !task.nextId) {
      const dueDate = R.nextDueDate(task.dueDate, task.repeat, R.officeClock(at).date);
      const copy = {
        title: task.title, description: task.description, priority: task.priority, status: "todo", dueDate, dueTime: task.dueTime,
        assignees: task.assignees, createdBy: task.createdBy, labels: task.labels, links: task.links, repeat: task.repeat,
        estimateHours: task.estimateHours ?? null, blockedReason: "",
        checklist: (task.checklist || []).map((item) => ({ ...item, id: shortId(), done: false, doneAt: null, doneBy: null })),
        repeatOf: task.repeatOf || task._id, number: await store.nextNumber(), createdAt: at, updatedAt: at, assignedAt: at, completedAt: null, version: 1,
        updates: [{ id: shortId(), kind: "created", by: { id: "system", name: "Tasks" }, at, text: `Repeats ${task.repeat.every}; continues ${label(task)}.` }],
      };
      const { insertedId } = await items.insertOne(copy);
      await items.updateOne({ _id: task._id }, { $set: { nextId: insertedId } });
    }
  }

  // ---------- bootstrap ----------

  router.get("/bootstrap", wrap(async (req, res) => {
    const { schedules, meta } = await store.collections();
    const [team, schedule, settings] = await Promise.all([people(), schedules.findOne({ _id: me(req).id }), settingsOf(meta)]);
    res.json({
      me: { ...me(req), level: level(req) }, people: team.map(({ id, name, level: access }) => ({ id, name, ...(["edit", "manage"].includes(access) ? { seesAll: true } : {}) })), settings, schedule,
      today: R.officeClock(now()).date, templates: R.TEMPLATES, reportFields: R.REPORT_FIELDS, limits: R.LIMITS,
      statuses: R.STATUSES.map((value) => ({ value, label: R.STATUS_LABELS[value] })), priorities: R.PRIORITIES,
    });
  }));

  // ---------- tasks ----------

  router.get("/tasks", wrap(async (req, res) => {
    const { items } = await store.collections();
    const self = me(req).id;
    const scope = ["mine", "created", "team"].includes(req.query.scope) ? req.query.scope : "mine";
    if (scope === "team") requireLead(req);
    const filter = {};
    if (scope === "mine") filter["assignees.id"] = self;
    if (scope === "created") filter["createdBy.id"] = self;
    if (typeof req.query.person === "string" && req.query.person) {
      if (!isLead(req) && req.query.person !== self) throw forbidden();
      filter["assignees.id"] = req.query.person;
    }
    const status = typeof req.query.status === "string" ? req.query.status : "open";
    if (status === "open") filter.status = { $in: R.OPEN_STATUSES };
    else if (status === "done") filter.status = "done";
    else if (R.STATUSES.includes(status)) filter.status = status;
    if (status === "done" || status === "all") {
      const since = new Date(now().getTime() - 60 * 86400000);
      if (status === "done") filter.completedAt = { $gte: since };
      else filter.$or = [{ status: { $in: R.OPEN_STATUSES } }, { updatedAt: { $gte: since } }];
    }
    if (typeof req.query.label === "string" && req.query.label) filter.labels = req.query.label.toLowerCase();
    const query = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 80) : "";
    if (query) {
      const number = /^t-?(\d+)$/i.exec(query);
      filter[number ? "number" : "title"] = number ? Number(number[1]) : { $regex: query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    }
    const found = await items.find(filter, { projection: { "updates.text": 0 } }).sort({ updatedAt: -1 }).limit(LIST_LIMIT).toArray();
    const visible = found.filter((task) => R.canSeeTask(task, req.user, level(req)));
    res.set("Cache-Control", "no-store").json({ tasks: visible.map((task) => taskView(task, req)), truncated: found.length === LIST_LIMIT });
  }));

  router.post("/tasks", wrap(async (req, res) => {
    const { items } = await store.collections();
    const input = R.cleanTask(req.body);
    // The same rule as moving a task to Blocked: a blocked task says what it is waiting on.
    if (input.status === "blocked" && !input.blockedReason) throw new R.TaskError(400, "Say what is blocking this task, so someone can help.");
    const self = me(req);
    if (!input.assigneeIds.length) input.assigneeIds = [self.id];
    R.assertCanAssign(input.assigneeIds, req.user, level(req));
    const assignees = resolveAssignees(input.assigneeIds, await people());
    const at = now();
    const { assigneeIds: _chosen, ...fields } = input;
    const task = {
      ...fields, assignees, createdBy: self, number: await store.nextNumber(), createdAt: at, updatedAt: at, assignedAt: at,
      completedAt: input.status === "done" ? at : null, version: 1,
      checklist: fields.checklist.map((item) => (item.done ? { ...item, doneBy: self } : item)),
      updates: [{ id: shortId(), kind: "created", by: self, at, text: "" }],
    };
    const { insertedId } = await items.insertOne(task);
    const others = assignees.filter((person) => person.id !== self.id);
    if (others.length) await logActivity(req, { action: "tasks.assigned", module: "tasks", details: { task: label(task), title: task.title, to: others.map((person) => person.name) } });
    res.status(201).json({ task: taskView({ ...task, _id: insertedId }, req) });
  }));

  router.get("/tasks/:id", wrap(async (req, res) => {
    const { items } = await store.collections();
    const task = await loadTask(items, req.params.id, req);
    const related = task.repeatOf || task.nextId
      ? await items.find({ $or: [{ _id: task.repeatOf || task._id }, { repeatOf: task.repeatOf || task._id }] }, { projection: { number: 1, status: 1, dueDate: 1 } }).sort({ number: -1 }).limit(12).toArray()
      : [];
    res.set("Cache-Control", "no-store").json({
      task: { ...taskView(task, req), updates: (task.updates || []).slice(-UPDATES_KEPT) },
      series: related.filter((entry) => String(entry._id) !== String(task._id)).map((entry) => ({ id: String(entry._id), label: `T-${entry.number}`, status: entry.status, dueDate: entry.dueDate })),
    });
  }));

  router.patch("/tasks/:id", wrap(async (req, res) => {
    const { items } = await store.collections();
    const task = await loadTask(items, req.params.id, req);
    const rights = R.taskRights(task, req.user, level(req));
    const version = req.body?.version;
    if (!Number.isInteger(version)) throw new R.TaskError(400, "Reload the task and try again.");
    const { version: _v, ...body } = req.body;
    const changes = R.cleanTask(body, { partial: true, previous: task });
    const keys = Object.keys(changes);
    if (!keys.length) throw new R.TaskError(400, "Nothing to change.");
    if (rights !== "all" && keys.some((key) => !R.PROGRESS_FIELDS.includes(key))) {
      throw forbidden("You can update the status, checklist and progress of this task. Ask whoever gave it to you to change the rest.");
    }
    const self = me(req);
    const at = now();
    const set = {};
    const entries = [];
    for (const key of keys) if (!["status", "assigneeIds", "checklist"].includes(key)) set[key] = changes[key];
    if (changes.checklist) {
      set.checklist = changes.checklist.map((item) => (item.done && !item.doneBy ? { ...item, doneBy: self } : item));
      const before = (task.checklist || []).filter((item) => item.done).length;
      const after = set.checklist.filter((item) => item.done).length;
      if (after !== before) entries.push({ id: shortId(), kind: "checklist", by: self, at, text: `${after} of ${set.checklist.length} checklist items done` });
    }
    if (changes.assigneeIds) {
      R.assertCanAssign(changes.assigneeIds, req.user, level(req));
      if (!changes.assigneeIds.length) throw new R.TaskError(400, "A task needs at least one person.");
      set.assignees = resolveAssignees(changes.assigneeIds, await people());
      const before = new Set(task.assignees.map((person) => person.id));
      const added = set.assignees.filter((person) => !before.has(person.id));
      if (added.length) {
        set.assignedAt = at;
        entries.push({ id: shortId(), kind: "assigned", by: self, at, text: `Gave it to ${added.map((person) => person.name).join(", ")}` });
        await logActivity(req, { action: "tasks.assigned", module: "tasks", details: { task: label(task), title: task.title, to: added.map((person) => person.name) } });
      }
      if (set.assignees.length === task.assignees.length && !added.length) delete set.assignees;
    }
    const otherEdits = keys.filter((key) => !["status", "checklist", "assigneeIds", "blockedReason"].includes(key));
    if (otherEdits.length) entries.push({ id: shortId(), kind: "edited", by: self, at, text: `Changed ${otherEdits.map((key) => ({ dueDate: "due date", dueTime: "due time", estimateHours: "estimate", repeat: "repeat" }[key] || key)).join(", ")}` });

    const newStatus = changes.status && changes.status !== task.status ? changes.status : null;
    if (newStatus === "blocked" && !(changes.blockedReason ?? task.blockedReason)) throw new R.TaskError(400, "Say what is blocking this task, so someone can help.");
    if (newStatus) {
      await changeStatus({ items, task, status: newStatus, by: self, note: newStatus === "blocked" ? (changes.blockedReason || "") : "", extra: set, version });
      if (entries.length) await items.updateOne({ _id: task._id }, { $push: { updates: { $each: entries, $slice: -UPDATES_KEPT } } });
    } else {
      const result = await items.updateOne({ _id: task._id, version }, { $set: { ...set, updatedAt: at }, $inc: { version: 1 }, ...(entries.length ? { $push: { updates: { $each: entries, $slice: -UPDATES_KEPT } } } : {}) });
      if (!result.matchedCount) throw conflict();
    }
    const saved = await items.findOne({ _id: task._id });
    res.json({ task: { ...taskView(saved, req), updates: saved.updates } });
  }));

  router.post("/tasks/:id/comments", wrap(async (req, res) => {
    const { items } = await store.collections();
    const task = await loadTask(items, req.params.id, req);
    const body = R.text(req.body?.text, R.LIMITS.comment, "Comment", { required: true });
    const self = me(req);
    // "@Name" mentions someone who can open the task (edit or manage, or already on it), so the bell link works.
    const lower = body.toLowerCase();
    const onTask = new Set([...(task.assignees || []).map((person) => person.id), task.createdBy?.id]);
    const mentions = (await people())
      .filter((person) => person.id !== self.id && (["edit", "manage"].includes(person.level) || onTask.has(person.id)) && lower.includes(`@${person.name.toLowerCase()}`))
      .map((person) => ({ id: person.id, name: person.name }));
    const entry = { id: shortId(), kind: "comment", by: self, at: now(), text: body, ...(mentions.length ? { mentions } : {}) };
    await items.updateOne({ _id: task._id }, { $push: { updates: { $each: [entry], $slice: -UPDATES_KEPT } }, $set: { updatedAt: entry.at } });
    res.status(201).json({ entry });
  }));

  router.delete("/tasks/:id", wrap(async (req, res) => {
    const { items } = await store.collections();
    const task = await loadTask(items, req.params.id, req);
    if (!R.canDeleteTask(task, req.user, level(req))) throw forbidden("Only whoever made this task, or someone who can manage Tasks, can delete it. You can cancel it instead.");
    await items.deleteOne({ _id: task._id });
    await logActivity(req, { action: "tasks.deleted", module: "tasks", details: { task: label(task), title: task.title } });
    res.status(204).end();
  }));

  // ---------- reports ----------

  const personFor = async (req, requested) => {
    const self = me(req).id;
    const id = typeof requested === "string" && requested ? requested : self;
    if (id !== self) {
      requireLead(req);
      if (!R.isObjectId(id)) throw new R.TaskError(400, "Choose a person from the list.");
    }
    return id;
  };

  const dateParam = (value) => {
    const date = value || R.officeClock(now()).date;
    if (!R.isDate(date)) throw new R.TaskError(400, "Choose a valid date.");
    return date;
  };

  router.get("/day", wrap(async (req, res) => {
    const { items, reports, schedules, days, meta, nudges } = await store.collections();
    const userId = await personFor(req, req.query.user);
    const date = dateParam(req.query.date);
    // Tasks finished on that office day (India time), so My day can show progress and undo a slip.
    const dayStart = new Date(`${date}T00:00:00+05:30`);
    const [schedule, dayReports, dayMarks, settings, openTasks, asks, finished] = await Promise.all([
      schedules.findOne({ _id: userId }), reports.find({ userId, date }).toArray(),
      days.find({ date, $or: [{ userId }, { kind: "holiday" }] }).toArray(), settingsOf(meta),
      items.find({ "assignees.id": userId, status: { $in: R.OPEN_STATUSES } }, { projection: { updates: 0 } }).sort({ dueDate: 1, number: 1 }).limit(100).toArray(),
      nudges.find({ to: userId, date }).sort({ at: -1 }).limit(10).toArray(),
      items.find({ "assignees.id": userId, status: "done", completedAt: { $gte: dayStart, $lt: new Date(dayStart.getTime() + 86400000) } }, { projection: { updates: 0 } }).sort({ completedAt: -1 }).limit(50).toArray(),
    ]);
    const board = R.dayBoard({ schedule, date, reports: dayReports, days: dayMarks, userId, now: now(), settings });
    res.set("Cache-Control", "no-store").json({
      ...board, schedule, settings,
      tasks: openTasks.map((task) => taskView(task, req)),
      finished: finished.map((task) => taskView(task, req)),
      // A reminder stops showing once the report it asked for is sent.
      nudges: asks.filter((nudge) => !answered(nudge, dayReports, board))
        .map((nudge) => ({ id: String(nudge._id), by: nudge.by.name, slot: nudge.slot, at: nudge.at, text: nudge.text })),
    });
  }));

  router.put("/reports/:date/:slot", wrap(async (req, res) => {
    const { items, reports, schedules } = await store.collections();
    const self = me(req);
    const { date, slot: key } = req.params;
    if (!R.isDate(date)) throw new R.TaskError(400, "Choose a valid date.");
    const today = R.officeClock(now()).date;
    if (date > today) throw new R.TaskError(400, "Reports can't be sent for a day that hasn't started.");
    if (date < R.addDays(today, -REPORT_EDIT_DAYS)) throw new R.TaskError(400, `Reports older than ${REPORT_EDIT_DAYS} days can't be sent or changed.`);
    const schedule = await schedules.findOne({ _id: self.id });
    const slot = R.scheduleOn(schedule, date)?.slots?.find((entry) => entry.key === key);
    if (!slot) throw new R.TaskError(400, "This report is not part of your schedule. Ask HR to set your reports.");
    const input = R.cleanReport(req.body, slot.kind);
    const id = `${self.id}:${date}:${key}`;
    const at = now();
    const existing = await reports.findOne({ _id: id });
    const doc = {
      userId: self.id, name: self.name, date, slot: key, slotLabel: slot.label, kind: slot.kind, due: slot.due,
      answers: input.answers, hours: input.hours, taskUpdates: [],
      submittedAt: existing?.submittedAt || at, editedAt: existing ? at : null, comments: existing?.comments || [],
      reviewedBy: existing?.reviewedBy || null, reviewedAt: existing?.reviewedAt || null,
    };
    // Task progress sent with the report moves the tasks too.
    for (const update of input.taskUpdates) {
      const task = await items.findOne({ _id: new ObjectId(update.taskId) });
      if (!task || !R.taskRights(task, req.user, level(req))) continue;
      if (task.status === update.status) continue;
      if (update.status === "blocked") continue; // blocking needs a reason: done on the task itself
      await changeStatus({ items, task, status: update.status, by: self, note: `From the ${slot.label} report` });
      doc.taskUpdates.push({ taskId: update.taskId, label: label(task), title: task.title, from: task.status, to: update.status });
    }
    if (existing?.taskUpdates?.length) doc.taskUpdates = [...existing.taskUpdates, ...doc.taskUpdates].slice(-30);
    await reports.replaceOne({ _id: id }, doc, { upsert: true });
    res.status(existing ? 200 : 201).json({ report: { ...doc, _id: id } });
  }));

  router.get("/reports", wrap(async (req, res) => {
    const { reports } = await store.collections();
    const today = R.officeClock(now()).date;
    const to = dateParam(req.query.to || today);
    const from = dateParam(req.query.from || R.addDays(to, -6));
    if (from > to || from < R.addDays(to, -62)) throw new R.TaskError(400, "Choose up to two months at a time.");
    const filter = { date: { $gte: from, $lte: to } };
    if (req.query.user === "all") requireLead(req);
    else filter.userId = await personFor(req, req.query.user);
    const found = await reports.find(filter).sort({ date: -1, due: -1 }).limit(1000).toArray();
    res.set("Cache-Control", "no-store").json({ from, to, reports: found });
  }));

  router.post("/reports/:id/comments", wrap(async (req, res) => {
    const { reports } = await store.collections();
    const report = await reports.findOne({ _id: String(req.params.id) });
    if (!report) throw new R.TaskError(404, "This report no longer exists.");
    const self = me(req);
    if (report.userId !== self.id && !isLead(req)) throw forbidden();
    const reviewing = report.userId !== self.id;
    const body = R.text(req.body?.text, R.LIMITS.comment, "Comment", { required: !(reviewing && req.body?.reviewed === true) });
    const at = now();
    const update = { $set: {} };
    if (body) update.$push = { comments: { $each: [{ id: shortId(), by: self, at, text: body }], $slice: -50 } };
    if (reviewing) update.$set = { reviewedBy: self, reviewedAt: at };
    if (!Object.keys(update.$set).length) delete update.$set;
    await reports.updateOne({ _id: report._id }, update);
    res.json({ report: await reports.findOne({ _id: report._id }) });
  }));

  // ---------- team ----------

  router.get("/team", wrap(async (req, res) => {
    requireLead(req);
    const { items, reports, schedules, days, meta } = await store.collections();
    const date = dateParam(req.query.date);
    const [team, allSchedules, dayReports, dayMarks, settings, open] = await Promise.all([
      people(), schedules.find({}).toArray(), reports.find({ date }).toArray(),
      days.find({ date }).toArray(), settingsOf(meta),
      items.find({ status: { $in: R.OPEN_STATUSES } }, { projection: { updates: 0, description: 0, checklist: 0, links: 0 } }).limit(3000).toArray(),
    ]);
    const at = now();
    const byPerson = team.map((person) => {
      const schedule = allSchedules.find((entry) => entry._id === person.id) || null;
      const mine = open.filter((task) => task.assignees.some((assignee) => assignee.id === person.id));
      const board = R.dayBoard({ schedule, date, reports: dayReports, days: dayMarks, userId: person.id, now: at, settings });
      return {
        id: person.id, name: person.name, level: person.level, hasSchedule: Boolean(schedule?.active), ...board,
        open: mine.length, overdue: mine.filter((task) => R.isOverdue(task, at)).length,
        blocked: mine.filter((task) => task.status === "blocked").map((task) => ({ id: String(task._id), label: label(task), title: task.title, reason: task.blockedReason })),
        working: mine.filter((task) => task.status === "in_progress").slice(0, 5).map((task) => ({ id: String(task._id), label: label(task), title: task.title, dueDate: task.dueDate, priority: task.priority })),
      };
    }).filter((person) => person.hasSchedule || person.open || person.slots.length);
    const count = (state) => byPerson.reduce((sum, person) => sum + person.slots.filter((slot) => slot.state === state).length, 0);
    // People and reports are counted apart: one person can owe two reports.
    const peopleWith = (state) => byPerson.filter((person) => person.slots.some((slot) => slot.state === state)).length;
    res.set("Cache-Control", "no-store").json({
      date, settings, people: byPerson,
      totals: { sent: count("done") + count("late"), late: count("late"), missed: count("missed"), due: count("due"),
        expected: byPerson.reduce((sum, person) => sum + person.slots.filter((slot) => slot.state !== "off").length, 0),
        missedPeople: peopleWith("missed"), duePeople: peopleWith("due"),
        dueToday: open.filter((task) => task.dueDate === date).length,
        onLeave: byPerson.filter((person) => person.off && person.off.kind !== "holiday").length,
        // A task shared by two people is still one task.
        overdue: open.filter((task) => R.isOverdue(task, at)).length, blocked: open.filter((task) => task.status === "blocked").length },
    });
  }));

  router.post("/nudges", wrap(async (req, res) => {
    requireLead(req);
    const { nudges } = await store.collections();
    const userId = String(req.body?.userId || "");
    if (!R.isObjectId(userId)) throw new R.TaskError(400, "Choose a person from the list.");
    const date = dateParam(req.body?.date);
    const slot = typeof req.body?.slot === "string" ? req.body.slot.slice(0, 16) : null;
    const message = R.text(req.body?.text, R.LIMITS.note, "Message");
    const at = now();
    const recent = await nudges.findOne({ to: userId, date, slot, at: { $gte: new Date(at.getTime() - 30 * 60000) } });
    if (recent) throw new R.TaskError(429, "A reminder was sent less than 30 minutes ago.");
    const { insertedId } = await nudges.insertOne({ to: userId, by: me(req), date, slot, text: message, at });
    res.status(201).json({ id: String(insertedId) });
  }));

  // ---------- schedules and settings ----------

  router.get("/schedules", wrap(async (req, res) => {
    requireLead(req);
    const { schedules, meta } = await store.collections();
    const [team, all, settings] = await Promise.all([people(), schedules.find({}).toArray(), settingsOf(meta)]);
    res.set("Cache-Control", "no-store").json({
      settings, templates: R.TEMPLATES,
      people: team.map((person) => ({ ...person, schedule: all.find((entry) => entry._id === person.id) || null })),
    });
  }));

  router.put("/schedules/:userId", wrap(async (req, res) => {
    requireManager(req);
    const { schedules, meta } = await store.collections();
    const userId = String(req.params.userId);
    const person = (await people()).find((entry) => entry.id === userId);
    if (!person) throw new R.TaskError(404, "This person doesn't have Tasks. Give them the module first.");
    const schedule = R.cleanSchedule(req.body, await settingsOf(meta));
    const existing = await schedules.findOne({ _id: userId });
    // The change applies from today; earlier days keep the reports they had (see R.nextSchedule).
    const at = now();
    const doc = { ...R.nextSchedule(existing, schedule, at), name: person.name, updatedBy: me(req), updatedAt: at };
    await schedules.replaceOne({ _id: userId }, doc, { upsert: true });
    await logActivity(req, { action: "tasks.schedule_changed", module: "tasks", details: { person: person.name, reports: schedule.active ? schedule.slots.map((slot) => slot.label) : "off" } });
    res.json({ schedule: { ...doc, _id: userId } });
  }));

  router.get("/settings", wrap(async (req, res) => {
    const { meta } = await store.collections();
    res.json({ settings: await settingsOf(meta) });
  }));

  router.put("/settings", wrap(async (req, res) => {
    requireManager(req);
    const { meta } = await store.collections();
    const changes = R.cleanSettings(req.body);
    await meta.updateOne({ _id: "settings" }, { $set: changes }, { upsert: true });
    await logActivity(req, { action: "tasks.settings_changed", module: "tasks", details: changes });
    res.json({ settings: await settingsOf(meta) });
  }));

  // ---------- leave and holidays ----------

  router.get("/days", wrap(async (req, res) => {
    const { days } = await store.collections();
    const month = R.isMonth(req.query.month) ? req.query.month : R.monthOf(R.officeClock(now()).date);
    const filter = { date: { $gte: `${month}-01`, $lte: `${month}-31` } };
    if (!isLead(req)) filter.$or = [{ userId: me(req).id }, { kind: "holiday" }];
    const found = await days.find(filter).sort({ date: 1 }).toArray();
    res.set("Cache-Control", "no-store").json({ month, days: found.map((day) => ({ ...day, _id: String(day._id) })) });
  }));

  router.post("/days", wrap(async (req, res) => {
    const { days } = await store.collections();
    const self = me(req);
    const day = R.cleanDay(req.body, { canManage: isManager(req), userId: self.id });
    const today = R.officeClock(now()).date;
    if (!isManager(req) && day.date < R.addDays(today, -REPORT_EDIT_DAYS)) throw new R.TaskError(400, `Leave older than ${REPORT_EDIT_DAYS} days can only be added by HR.`);
    let name = null;
    if (day.userId) {
      name = (await people()).find((person) => person.id === day.userId)?.name;
      if (!name) throw new R.TaskError(400, "Choose a person from the list.");
    }
    const doc = { ...day, name, by: self, at: now() };
    try {
      const { insertedId } = await days.insertOne(doc);
      if (day.kind === "holiday") await logActivity(req, { action: "tasks.holiday_added", module: "tasks", details: { date: day.date, note: day.note } });
      res.status(201).json({ day: { ...doc, _id: String(insertedId) } });
    } catch (error) {
      if (error?.code === 11000) throw new R.TaskError(409, day.kind === "holiday" ? "That date is already a holiday." : "That day is already marked. Remove it first to change it.");
      throw error;
    }
  }));

  router.delete("/days/:id", wrap(async (req, res) => {
    const { days } = await store.collections();
    if (!R.isObjectId(req.params.id)) throw new R.TaskError(404, "This day is no longer marked.");
    const day = await days.findOne({ _id: new ObjectId(req.params.id) });
    if (!day) throw new R.TaskError(404, "This day is no longer marked.");
    if (!isManager(req) && day.userId !== me(req).id) throw forbidden("You can only remove your own leave.");
    await days.deleteOne({ _id: day._id });
    res.status(204).end();
  }));

  // ---------- month end ----------

  async function monthData(month, ids) {
    const { items, reports, schedules, days, meta, reviews } = await store.collections();
    const from = `${month}-01`; const to = `${month}-31`;
    const start = R.officeInstant(from); const end = R.officeInstant(R.addDays(`${month}-${String(R.monthDates(month).length).padStart(2, "0")}`, 1));
    const [tasks, monthReports, allSchedules, monthDays, settings, monthReviews] = await Promise.all([
      items.find({ "assignees.id": { $in: ids }, $or: [{ dueDate: { $gte: from, $lte: to } }, { completedAt: { $gte: start, $lt: end } }, { status: { $in: R.OPEN_STATUSES } }] },
        { projection: { updates: 0, description: 0, checklist: 0, links: 0 } }).toArray(),
      reports.find({ date: { $gte: from, $lte: to }, userId: { $in: ids } }, { projection: { answers: 0, comments: 0 } }).toArray(),
      schedules.find({ _id: { $in: ids } }).toArray(), days.find({ date: { $gte: from, $lte: to } }).toArray(), settingsOf(meta),
      reviews.find({ month, userId: { $in: ids } }).toArray(),
    ]);
    return ids.map((userId) => ({
      ...R.monthSummary({ userId, month, tasks, reports: monthReports, schedule: allSchedules.find((entry) => entry._id === userId) || null, days: monthDays, now: now(), settings }),
      review: monthReviews.find((entry) => entry.userId === userId) || null,
      hasSchedule: Boolean(allSchedules.find((entry) => entry._id === userId)?.active),
    }));
  }

  const monthParam = (value) => {
    const month = value || R.monthOf(R.officeClock(now()).date);
    if (!R.isMonth(month)) throw new R.TaskError(400, "Choose a valid month.");
    return month;
  };

  router.get("/month", wrap(async (req, res) => {
    const month = monthParam(req.query.month);
    const team = await people();
    const self = me(req).id;
    const chosen = isLead(req) ? team : team.filter((person) => person.id === self);
    const rows = await monthData(month, chosen.map((person) => person.id));
    const named = rows.map((row) => ({ ...row, name: chosen.find((person) => person.id === row.userId)?.name || "Someone" }))
      .filter((row) => row.userId === self || row.hasSchedule || row.tasks.finished || row.tasks.dueInMonth || row.tasks.overdueOpen);
    res.set("Cache-Control", "no-store").json({ month, people: named });
  }));

  router.put("/month/:month/reviews/:userId", wrap(async (req, res) => {
    requireManager(req);
    const { reviews } = await store.collections();
    const month = monthParam(req.params.month);
    const userId = String(req.params.userId);
    const person = (await people()).find((entry) => entry.id === userId);
    if (!person) throw new R.TaskError(404, "This person doesn't have Tasks.");
    if (userId === me(req).id) throw forbidden("Someone else writes your month-end review. Add your own note instead.");
    const review = R.cleanReview(req.body);
    await reviews.updateOne({ _id: `${userId}:${month}` }, { $set: { ...review, userId, month, name: person.name, by: me(req), at: now() } }, { upsert: true });
    await logActivity(req, { action: "tasks.review_saved", module: "tasks", details: { person: person.name, month } });
    res.json({ review: await reviews.findOne({ _id: `${userId}:${month}` }) });
  }));

  router.put("/month/:month/self", wrap(async (req, res) => {
    const { reviews } = await store.collections();
    const month = monthParam(req.params.month);
    const self = me(req);
    const note = R.text(req.body?.note, R.LIMITS.remarks, "Your note");
    await reviews.updateOne({ _id: `${self.id}:${month}` }, { $set: { userId: self.id, month, name: self.name, selfNote: note, selfAt: now() } }, { upsert: true });
    res.json({ review: await reviews.findOne({ _id: `${self.id}:${month}` }) });
  }));

  router.get("/month/:month/export", wrap(async (req, res) => {
    requireLead(req);
    const month = monthParam(req.params.month);
    const team = await people();
    const rows = (await monthData(month, team.map((person) => person.id)))
      .filter((row) => row.hasSchedule || row.tasks.finished || row.tasks.dueInMonth || row.tasks.overdueOpen);
    const header = ["Person", "Tasks finished", "On time", "Late", "On-time rate %", "Deadlines missed", "Overdue now", "Reports expected", "Reports sent",
      "Sent late", "Missed", "On-time report rate %", "Leave days", "Half days", "Hours reported", "Rating", "What went well", "What to improve", "Goals", "Own note"];
    const lines = [header, ...rows.map((row) => {
      const name = team.find((person) => person.id === row.userId)?.name || "";
      return [name, row.tasks.finished, row.tasks.onTime, row.tasks.late, row.tasks.onTimeRate ?? "", row.tasks.missedDeadlines, row.tasks.overdueOpen,
        row.reports.expected, row.reports.sent, row.reports.late, row.reports.missed, row.reports.rate ?? "", row.leaveDays, row.halfDays, row.hours,
        row.review?.rating ?? "", row.review?.strengths || "", row.review?.improve || "", row.review?.goals || "", row.review?.selfNote || ""];
    })];
    await logActivity(req, { action: "tasks.month_exported", module: "tasks", details: { month } });
    res.set({ "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="team-month-${month}.csv"` })
      .send(`\uFEFF${lines.map((line) => line.map(csvCell).join(",")).join("\r\n")}\r\n`);
  }));

  // ---------- home and bell ----------

  router.get("/summary", wrap(async (req, res) => {
    const { items, reports, schedules, days, meta } = await store.collections();
    const self = me(req).id;
    const at = now();
    const date = R.officeClock(at).date;
    const [mine, schedule, todays, marks, settings] = await Promise.all([
      items.find({ "assignees.id": self, status: { $in: R.OPEN_STATUSES } }, { projection: { status: 1, dueDate: 1, dueTime: 1, number: 1, title: 1, version: 1 } }).toArray(),
      schedules.findOne({ _id: self }), reports.find({ userId: self, date }).toArray(),
      days.find({ date, $or: [{ userId: self }, { kind: "holiday" }] }).toArray(), settingsOf(meta),
    ]);
    const board = R.dayBoard({ schedule, date, reports: todays, days: marks, userId: self, now: at, settings });
    // Done today, as saved: this person's tasks finished since the office day began, and their reports sent.
    const finishedToday = await items.countDocuments({ "assignees.id": self, status: "done", completedAt: { $gte: officeDayStart(at) } });
    const summary = {
      clearedToday: finishedToday + board.slots.filter((slot) => slot.state === "done" || slot.state === "late").length,
      open: mine.length, overdue: mine.filter((task) => R.isOverdue(task, at)).length,
      dueToday: mine.filter((task) => task.dueDate === date).length,
      reportsDue: board.slots.filter((slot) => slot.state === "due" || slot.state === "missed").length,
      // The reports owed now, so the home can open the right one to write.
      dueReports: board.slots.filter((slot) => slot.state === "due" || slot.state === "missed")
        .map((slot) => ({ key: slot.key, label: slot.label, due: slot.due, state: slot.state })),
      reportsLeft: board.slots.filter((slot) => ["due", "missed", "upcoming"].includes(slot.state)).length,
      reportsSent: board.slots.filter((slot) => slot.state === "done" || slot.state === "late").length,
      reportsToday: board.slots.filter((slot) => slot.state !== "off").length,
      // The most overdue few, so the home can mark them done in one click.
      overdueTasks: mine.filter((task) => R.isOverdue(task, at)).sort((a, b) => `${a.dueDate} ${a.dueTime || ""}`.localeCompare(`${b.dueDate} ${b.dueTime || ""}`)).slice(0, 3)
        .map((task) => ({ id: String(task._id), label: label(task), title: task.title, version: task.version, dueDate: task.dueDate })),
      canUpdate: level(req) !== "view",
    };
    if (isLead(req)) {
      const [allSchedules, dayReports, dayMarks, blocked, dueBy] = await Promise.all([
        schedules.find({ active: true }).toArray(), reports.find({ date }).toArray(), days.find({ date }).toArray(),
        items.countDocuments({ status: "blocked" }),
        // Open tasks due today or earlier, for the team's overdue count (each task once, however many people have it).
        items.find({ status: { $in: R.OPEN_STATUSES }, dueDate: { $ne: null, $lte: date } }, { projection: { status: 1, dueDate: 1, dueTime: 1 } }).toArray(),
      ]);
      // Missed reports and the people who missed them are different figures: one person can miss two.
      const missedBy = allSchedules.map((entry) => R.dayBoard({ schedule: entry, date, reports: dayReports, days: dayMarks, userId: entry._id, now: at, settings })
        .slots.filter((slot) => slot.state === "missed").length);
      summary.teamMissed = missedBy.reduce((sum, n) => sum + n, 0);
      summary.teamMissedPeople = missedBy.filter((n) => n > 0).length;
      summary.blocked = blocked;
      summary.teamOverdue = dueBy.filter((task) => R.isOverdue(task, at)).length;
    }
    res.set("Cache-Control", "no-store").json({ summary });
  }));

  router.get("/notifications", wrap(async (req, res) => {
    const { items, reports, schedules, days, meta, nudges } = await store.collections();
    const self = me(req).id;
    const at = now();
    const date = R.officeClock(at).date;
    const since = new Date(at.getTime() - NOTIFY_DAYS * 86400000);
    const [schedule, todays, marks, settings, assigned, discussed, asks, reviewed] = await Promise.all([
      schedules.findOne({ _id: self }), reports.find({ userId: self, date }).toArray(),
      days.find({ date, $or: [{ userId: self }, { kind: "holiday" }] }).toArray(), settingsOf(meta),
      items.find({ "assignees.id": self, assignedAt: { $gte: since }, "createdBy.id": { $ne: self }, status: { $in: R.OPEN_STATUSES } }, { projection: { updates: 0 } }).limit(20).toArray(),
      items.find({ $or: [{ "assignees.id": self }, { "createdBy.id": self }, { "updates.mentions.id": self }], updatedAt: { $gte: since } }, { projection: { number: 1, title: 1, assignees: 1, createdBy: 1, updates: { $slice: -10 } } }).limit(50).toArray(),
      nudges.find({ to: self, at: { $gte: since } }).sort({ at: -1 }).limit(10).toArray(),
      reports.find({ userId: self, date: { $gte: R.addDays(date, -NOTIFY_DAYS) }, "comments.0": { $exists: true } }, { projection: { comments: { $slice: -3 }, slotLabel: 1, date: 1 } }).limit(20).toArray(),
    ]);
    const notes = [];
    const board = R.dayBoard({ schedule, date, reports: todays, days: marks, userId: self, now: at, settings });
    for (const slot of board.slots) {
      if (slot.state === "due") notes.push({ id: `tasks-due-${date}-${slot.key}`, module: "tasks", kind: "report", title: `${slot.label} report due at ${R.timeLabel(slot.due)}`, detail: "Send it from My day.", at: slot.remindAt, to: "/m/tasks" });
      if (slot.state === "missed") notes.push({ id: `tasks-missed-${date}-${slot.key}`, module: "tasks", kind: "report", title: `You missed the ${slot.label} report`, detail: "Send it now; it will show as late.", at: slot.closesAt, to: "/m/tasks" });
    }
    for (const task of assigned) notes.push({ id: `tasks-assigned-${task._id}-${new Date(task.assignedAt).getTime()}`, module: "tasks", kind: "task", title: `${task.createdBy.name} gave you a task`, detail: `${label(task)} · ${task.title}`, at: task.assignedAt, to: `/m/tasks/t/${task._id}` });
    for (const task of discussed) {
      for (const entry of task.updates || []) {
        if (entry.kind !== "comment" || entry.by?.id === self || new Date(entry.at) < since) continue;
        const mentioned = (entry.mentions || []).some((person) => person.id === self);
        const involved = task.assignees?.some((person) => person.id === self) || task.createdBy?.id === self;
        if (!mentioned && !involved) continue;
        notes.push({ id: `tasks-comment-${entry.id}`, module: "tasks", kind: "message", title: mentioned ? `${entry.by.name} mentioned you on ${label(task)}` : `${entry.by.name} commented on ${label(task)}`, detail: entry.text.slice(0, 120), at: entry.at, to: `/m/tasks/t/${task._id}` });
      }
    }
    const askedFor = asks.some((nudge) => nudge.slot)
      ? await reports.find({ _id: { $in: asks.filter((nudge) => nudge.slot).map((nudge) => `${self}:${nudge.date}:${nudge.slot}`) } }, { projection: { slot: 1, date: 1, userId: 1 } }).toArray()
      : [];
    for (const nudge of asks) if (!answered(nudge, askedFor, nudge.date === date ? board : null)) notes.push({ id: `tasks-nudge-${nudge._id}`, module: "tasks", kind: "report", title: `${nudge.by.name} asked for your report`, detail: nudge.text || "Please send it from My day.", at: nudge.at, to: "/m/tasks" });
    for (const report of reviewed) {
      for (const comment of report.comments || []) {
        if (comment.by?.id === self) continue;
        notes.push({ id: `tasks-feedback-${comment.id}`, module: "tasks", kind: "review", title: `${comment.by.name} replied to your ${report.slotLabel} report`, detail: comment.text.slice(0, 120), at: comment.at, to: `/m/tasks/reports?date=${report.date}` });
      }
    }
    if (isLead(req)) {
      const [allSchedules, dayReports, dayMarks, team] = await Promise.all([schedules.find({ active: true }).toArray(), reports.find({ date }).toArray(), days.find({ date }).toArray(), people()]);
      const missedBySlot = new Map();
      for (const entry of allSchedules) {
        if (entry._id === self || !team.some((person) => person.id === entry._id)) continue;
        for (const slot of R.dayBoard({ schedule: entry, date, reports: dayReports, days: dayMarks, userId: entry._id, now: at, settings }).slots) {
          if (slot.state !== "missed") continue;
          const key = `${slot.label}|${slot.due}`;
          const group = missedBySlot.get(key) || { slot, names: [] };
          group.names.push(entry.name || team.find((person) => person.id === entry._id)?.name || "Someone");
          missedBySlot.set(key, group);
        }
      }
      for (const { slot, names } of missedBySlot.values()) {
        notes.push({ id: `tasks-team-missed-${date}-${slot.key}-${slot.due}-${names.length}`, module: "tasks", kind: "report",
          title: `${names.length === 1 ? names[0] : `${names.length} people`} missed the ${slot.label} report`, detail: names.length > 1 ? names.join(", ") : "See who has sent what on Team today.", at: slot.closesAt, to: "/m/tasks/team" });
      }
      const blocked = await items.find({ status: "blocked", updatedAt: { $gte: since } }, { projection: { number: 1, title: 1, blockedReason: 1, updatedAt: 1, assignees: 1 } }).limit(10).toArray();
      for (const task of blocked) {
        if (task.assignees.some((person) => person.id === self)) continue;
        notes.push({ id: `tasks-blocked-${task._id}-${new Date(task.updatedAt).getTime()}`, module: "tasks", kind: "task", title: `${label(task)} is blocked`, detail: `${task.assignees.map((person) => person.name).join(", ")}: ${task.blockedReason || task.title}`.slice(0, 140), at: task.updatedAt, to: `/m/tasks/t/${task._id}` });
      }
    }
    res.set("Cache-Control", "no-store").json({ items: notes.filter((note) => new Date(note.at) <= at).sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 30) });
  }));

  router.use((req, res) => res.status(404).json({ message: "Not found." }));
  router.use(handleError);
  return router;
}

module.exports = { createTasksRouter };
