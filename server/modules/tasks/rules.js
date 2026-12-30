// Team Tasks rules: what a task, a report, a schedule and a leave day may hold, who may
// do what, and how report deadlines and month-end numbers are worked out. Pure
// functions only, so the routes and the tests share one source of truth.
//
// Levels (the person's Team Tasks access in Glow Hub):
//   view    team member: their own tasks (assigned to them or made by them), their own reports
//   edit    lead: also assigns tasks to anyone, sees every task and report, reviews reports
//   manage  HR or boss: also sets report schedules, holidays and settings, writes month-end reviews
//
// Dates are office dates in India (Asia/Kolkata, UTC+5:30, no daylight saving), as "YYYY-MM-DD".

class TaskError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

const TIME_ZONE = "Asia/Kolkata";
const IST_OFFSET_MINUTES = 330;
const DAY_MS = 86400000;

const STATUSES = Object.freeze(["todo", "in_progress", "blocked", "review", "done", "cancelled"]);
const OPEN_STATUSES = Object.freeze(["todo", "in_progress", "blocked", "review"]);
const STATUS_LABELS = Object.freeze({ todo: "To do", in_progress: "In progress", blocked: "Blocked", review: "In review", done: "Done", cancelled: "Cancelled" });
const PRIORITIES = Object.freeze(["low", "normal", "high", "urgent"]);
const REPEATS = Object.freeze(["none", "daily", "weekly", "monthly"]);
const LEVEL_RANK = Object.freeze({ view: 1, edit: 2, manage: 3 });

const LIMITS = Object.freeze({
  title: 160, description: 5000, label: 30, labels: 8, checklist: 50, checklistText: 300,
  links: 10, linkLabel: 80, url: 1000, comment: 2000, assignees: 10, reportField: 3000,
  blockedReason: 500, slots: 6, slotLabel: 40, note: 300, remarks: 3000, hours: 16,
});

// Report slots. `kind` decides which questions the report asks.
const SLOT_KINDS = Object.freeze(["start", "check", "end"]);
const REPORT_FIELDS = Object.freeze({
  start: [
    { key: "summary", label: "What will you work on today?", required: true },
    { key: "blockers", label: "Anything that could slow you down?" },
  ],
  check: [
    { key: "summary", label: "What have you done so far?", required: true },
    { key: "next", label: "What's next until the following report?" },
    { key: "blockers", label: "Anything blocking you?" },
  ],
  end: [
    { key: "summary", label: "What did you finish today?", required: true },
    { key: "pending", label: "What is still pending, and why?" },
    { key: "tomorrow", label: "Plan for tomorrow" },
    { key: "blockers", label: "Anything blocking you?" },
  ],
});

// Most people send two reports; some send four. Times are deadlines; a report can be sent any time that day.
const TEMPLATES = Object.freeze({
  two: Object.freeze([
    { key: "start", label: "Day start", due: "11:00", kind: "start" },
    { key: "eod", label: "End of day", due: "19:45", kind: "end" },
  ]),
  four: Object.freeze([
    { key: "start", label: "Day start", due: "11:00", kind: "start" },
    { key: "lunch", label: "Before lunch", due: "13:30", kind: "check" },
    { key: "mid", label: "Mid day", due: "16:30", kind: "check" },
    { key: "eod", label: "End of day", due: "19:45", kind: "end" },
  ]),
});

const DEFAULT_SETTINGS = Object.freeze({ graceMinutes: 15, remindBeforeMinutes: 15, defaultWorkdays: Object.freeze([1, 2, 3, 4, 5, 6]) });

// ---------- small checks ----------

const bad = (message) => new TaskError(400, message);
const isObjectId = (value) => typeof value === "string" && /^[a-f0-9]{24}$/i.test(value);
const isDate = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
  && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);
const isMonth = (value) => typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
const isTime = (value) => typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
const atLeast = (level, needed) => (LEVEL_RANK[level] || 0) >= LEVEL_RANK[needed];

/** Trims text, refuses more than `max` characters. Empty and missing both give "". */
function text(value, max, label, { required = false } = {}) {
  if (value == null) value = "";
  if (typeof value !== "string") throw bad(`${label} must be text.`);
  const clean = value.replace(/\r\n/g, "\n").trim();
  if (required && !clean) throw bad(`${label} is required.`);
  if (clean.length > max) throw bad(`${label} can be at most ${max} characters.`);
  return clean;
}

const oneOf = (value, list, label) => {
  if (!list.includes(value)) throw bad(`Choose a valid ${label}.`);
  return value;
};

const httpUrl = (value) => {
  const clean = text(value, LIMITS.url, "Link", { required: true });
  let url;
  try { url = new URL(clean); } catch { throw bad("Links must be full web addresses, starting with https://"); }
  if (!["http:", "https:"].includes(url.protocol)) throw bad("Links must start with http:// or https://");
  return url.toString();
};

// ---------- time ----------

const pad = (value) => String(value).padStart(2, "0");

/** Office date, minutes since midnight and weekday (0 = Sunday) for an instant. */
function officeClock(now = new Date()) {
  const shifted = new Date(now.getTime() + IST_OFFSET_MINUTES * 60000);
  return {
    date: `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`,
    minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
    weekday: shifted.getUTCDay(),
  };
}

/** The instant of an office date and "HH:MM" time. */
function officeInstant(date, time = "00:00") {
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(Date.parse(`${date}T00:00:00Z`) + (hours * 60 + minutes - IST_OFFSET_MINUTES) * 60000);
}

const weekdayOf = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();
const addDays = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
const monthOf = (date) => date.slice(0, 7);
const daysInMonth = (month) => {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number, 0)).getUTCDate();
};
const monthDates = (month) => Array.from({ length: daysInMonth(month) }, (_, index) => `${month}-${pad(index + 1)}`);

/** "16:30" as "4:30 pm". */
function timeLabel(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return `${((hours + 11) % 12) + 1}:${pad(minutes)} ${hours < 12 ? "am" : "pm"}`;
}

// ---------- tasks ----------

const STRING_FIELDS = { title: LIMITS.title, description: LIMITS.description, blockedReason: LIMITS.blockedReason };

function cleanChecklist(input, previous = []) {
  if (!Array.isArray(input)) throw bad("The checklist must be a list.");
  if (input.length > LIMITS.checklist) throw bad(`A checklist can have at most ${LIMITS.checklist} items.`);
  const known = new Map(previous.map((item) => [item.id, item]));
  return input.map((item, index) => {
    const label = text(item?.text, LIMITS.checklistText, `Checklist item ${index + 1}`, { required: true });
    const id = typeof item?.id === "string" && /^[a-z0-9-]{4,40}$/i.test(item.id) ? item.id : `c${Date.now().toString(36)}${index}${Math.random().toString(36).slice(2, 6)}`;
    const old = known.get(id);
    const done = item?.done === true;
    return { id, text: label, done, doneAt: done ? (old?.done ? old.doneAt : new Date()) : null, doneBy: done ? (old?.done ? old.doneBy : item.doneBy || null) : null };
  });
}

function cleanLinks(input) {
  if (!Array.isArray(input)) throw bad("Links must be a list.");
  if (input.length > LIMITS.links) throw bad(`A task can have at most ${LIMITS.links} links.`);
  return input.map((link) => ({ url: httpUrl(link?.url), label: text(link?.label, LIMITS.linkLabel, "Link name") }));
}

function cleanLabels(input) {
  if (!Array.isArray(input)) throw bad("Labels must be a list.");
  const labels = [...new Set(input.map((label) => text(label, LIMITS.label, "A label").toLowerCase()).filter(Boolean))];
  if (labels.length > LIMITS.labels) throw bad(`A task can have at most ${LIMITS.labels} labels.`);
  return labels;
}

function cleanRepeat(input) {
  if (input == null || input === "none") return null;
  const every = typeof input === "string" ? input : input?.every;
  oneOf(every, REPEATS, "repeat");
  if (every === "none") return null;
  return { every };
}

/**
 * Checks the fields of a new task or a change. `partial` allows leaving fields out.
 * Assignee ids are checked against the people list by the route.
 */
function cleanTask(input, { partial = false, previous = null } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw bad("Send the task as an object.");
  const out = {};
  const has = (key) => Object.hasOwn(input, key);
  if (!partial || has("title")) out.title = text(input.title, LIMITS.title, "Title", { required: true });
  for (const [key, max] of Object.entries(STRING_FIELDS)) {
    if (key !== "title" && has(key)) out[key] = text(input[key], max, key === "description" ? "Description" : "Blocked reason");
  }
  if (!partial || has("priority")) out.priority = oneOf(input.priority ?? "normal", PRIORITIES, "priority");
  if (!partial || has("status")) out.status = oneOf(input.status ?? "todo", STATUSES, "status");
  if (has("dueDate")) {
    if (input.dueDate == null || input.dueDate === "") out.dueDate = null;
    else if (!isDate(input.dueDate)) throw bad("Choose a valid due date.");
    else out.dueDate = input.dueDate;
  } else if (!partial) out.dueDate = null;
  if (has("dueTime")) {
    if (input.dueTime == null || input.dueTime === "") out.dueTime = null;
    else if (!isTime(input.dueTime)) throw bad("Choose a valid due time.");
    else out.dueTime = input.dueTime;
  } else if (!partial) out.dueTime = null;
  if (has("assigneeIds") || !partial) {
    const ids = input.assigneeIds ?? [];
    if (!Array.isArray(ids) || ids.some((id) => !isObjectId(String(id)))) throw bad("Choose people from the list.");
    const unique = [...new Set(ids.map(String))];
    if (unique.length > LIMITS.assignees) throw bad(`A task can have at most ${LIMITS.assignees} people.`);
    out.assigneeIds = unique;
  }
  if (has("labels") || !partial) out.labels = cleanLabels(input.labels ?? []);
  if (has("checklist") || !partial) out.checklist = cleanChecklist(input.checklist ?? [], previous?.checklist || []);
  if (has("links") || !partial) out.links = cleanLinks(input.links ?? []);
  if (has("repeat") || !partial) out.repeat = cleanRepeat(input.repeat);
  if (has("estimateHours")) {
    const hours = input.estimateHours;
    if (hours == null || hours === "") out.estimateHours = null;
    else if (typeof hours !== "number" || !Number.isFinite(hours) || hours < 0 || hours > 999) throw bad("Estimate must be between 0 and 999 hours.");
    else out.estimateHours = Math.round(hours * 4) / 4;
  }
  if (out.dueTime && !(out.dueDate ?? previous?.dueDate)) throw bad("Set a due date before a due time.");
  return out;
}

const idOf = (user) => String(user?._id ?? user?.id ?? "");
const isAssignee = (task, user) => (task.assignees || []).some((person) => person.id === idOf(user));
const isCreator = (task, user) => task.createdBy?.id === idOf(user);

/** Who sees a task: its people, whoever made it, and leads and above. */
const canSeeTask = (task, user, level) => atLeast(level, "edit") || isAssignee(task, user) || isCreator(task, user);

/**
 * What someone may change on a task they can see.
 *   "all"      every field (leads and above, and the maker of a task only for themselves)
 *   "progress" status, checklist, blocked reason and comments (the people doing it)
 */
function taskRights(task, user, level) {
  if (atLeast(level, "edit")) return "all";
  if (isCreator(task, user)) return "all";
  if (isAssignee(task, user)) return "progress";
  return null;
}
const PROGRESS_FIELDS = Object.freeze(["status", "checklist", "blockedReason"]);

/** Only leads and above give work to others; a team member's own tasks stay theirs. */
function assertCanAssign(assigneeIds, user, level) {
  if (atLeast(level, "edit")) return;
  if (assigneeIds.some((id) => id !== idOf(user))) throw new TaskError(403, "Only people who can edit Tasks can give tasks to others. Keep this task for yourself, or ask someone who can.");
}

const canDeleteTask = (task, user, level) => atLeast(level, "manage") || (isCreator(task, user) && (atLeast(level, "edit") || task.assignees.every((person) => person.id === idOf(user))));

/** Effective due instant: the due time, or the end of the due day. */
function dueInstant(task) {
  if (!task?.dueDate) return null;
  return officeInstant(task.dueDate, task.dueTime || "23:59");
}

const isOpen = (task) => OPEN_STATUSES.includes(task.status);
const isOverdue = (task, now = new Date()) => isOpen(task) && Boolean(task.dueDate) && dueInstant(task) < now;

/** Done on or before its due date (a task without a due date counts as on time). */
function finishedOnTime(task) {
  if (task.status !== "done" || !task.completedAt) return false;
  if (!task.dueDate) return true;
  return new Date(task.completedAt) <= dueInstant(task);
}

/** The due date of the next copy of a repeating task, from the one just finished. Sundays are skipped for daily work. */
function nextDueDate(dueDate, repeat, today) {
  if (!repeat?.every) return null;
  const from = dueDate || today;
  if (repeat.every === "daily") {
    let next = addDays(from, 1);
    while (weekdayOf(next) === 0) next = addDays(next, 1);
    if (next < today) { next = today; while (weekdayOf(next) === 0) next = addDays(next, 1); }
    return next;
  }
  if (repeat.every === "weekly") {
    let next = addDays(from, 7);
    while (next < today) next = addDays(next, 7);
    return next;
  }
  const step = (date) => {
    const [year, month, day] = date.split("-").map(Number);
    const target = `${month === 12 ? year + 1 : year}-${pad(month === 12 ? 1 : month + 1)}`;
    return `${target}-${pad(Math.min(day, daysInMonth(target)))}`;
  };
  let next = step(from);
  while (next < today) next = step(next);
  return next;
}

// ---------- schedules, leave and report slots ----------

/** Checks a report schedule. `template` fills the slots from TEMPLATES; otherwise `slots` are custom. */
function cleanSchedule(input, settings = DEFAULT_SETTINGS) {
  if (!input || typeof input !== "object") throw bad("Send the schedule as an object.");
  const active = input.active !== false;
  let slots;
  if (input.template && input.template !== "custom") {
    if (!TEMPLATES[input.template]) throw bad("Choose two reports, four reports or a custom list.");
    slots = TEMPLATES[input.template].map((slot) => ({ ...slot }));
  } else {
    if (!Array.isArray(input.slots) || !input.slots.length) throw bad("Add at least one report.");
    if (input.slots.length > LIMITS.slots) throw bad(`A day can have at most ${LIMITS.slots} reports.`);
    const keys = new Set();
    slots = input.slots.map((slot, index) => {
      const label = text(slot?.label, LIMITS.slotLabel, `Report ${index + 1} name`, { required: true });
      if (!isTime(slot?.due)) throw bad(`Choose a time for ${label}.`);
      const kind = oneOf(slot?.kind, SLOT_KINDS, `kind for ${label}`);
      let key = typeof slot?.key === "string" && /^[a-z][a-z0-9]{1,15}$/.test(slot.key) ? slot.key : label.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12) || `r${index + 1}`;
      if (!/^[a-z]/.test(key)) key = `r${key}`;
      while (keys.has(key)) key = `${key.slice(0, 14)}${index}`;
      keys.add(key);
      return { key, label, due: slot.due, kind };
    }).sort((a, b) => a.due.localeCompare(b.due));
  }
  const workdays = input.workdays ?? settings.defaultWorkdays;
  if (!Array.isArray(workdays) || !workdays.length || workdays.some((day) => !Number.isInteger(day) || day < 0 || day > 6)) throw bad("Choose at least one working day.");
  const template = input.template && input.template !== "custom" ? input.template : "custom";
  return { active, template, slots, workdays: [...new Set(workdays)].sort() };
}

/** Schedule versions kept per person; older ones drop off. */
const SCHEDULE_HISTORY = 60;

/**
 * The stored schedule after a change made at `at`. The new version applies from that office day;
 * the version it replaces covers the days before. Two changes on one day keep the first day's
 * starting point, so reports owed that morning stay owed.
 */
function nextSchedule(existing, schedule, at) {
  const today = officeClock(at).date;
  const past = Array.isArray(existing?.past) ? [...existing.past] : [];
  const currentFrom = existing ? existing.from || existing.since || today : null;
  let previousKeys = existing?.active ? existing.slots.map((slot) => slot.key) : [];
  if (existing && currentFrom < today) {
    past.unshift({ from: currentFrom, to: addDays(today, -1), active: existing.active, slots: existing.slots, workdays: existing.workdays });
  } else if (existing && Array.isArray(existing.previousKeys)) {
    previousKeys = existing.previousKeys;
  }
  return { ...schedule, since: existing?.since || today, from: today, changedAt: at, previousKeys, past: past.slice(0, SCHEDULE_HISTORY) };
}

function cleanSettings(input) {
  const out = {};
  for (const [key, max] of [["graceMinutes", 120], ["remindBeforeMinutes", 120]]) {
    const value = input?.[key];
    if (value === undefined) continue;
    if (!Number.isInteger(value) || value < 0 || value > max) throw bad(`Choose 0 to ${max} minutes.`);
    out[key] = value;
  }
  if (input?.defaultWorkdays !== undefined) out.defaultWorkdays = cleanSchedule({ template: "two", workdays: input.defaultWorkdays }).workdays;
  return out;
}

const DAY_KINDS = Object.freeze(["leave", "half", "holiday"]);
const DAY_LABELS = Object.freeze({ leave: "On leave", half: "Half day", holiday: "Holiday" });

/** The leave or holiday that applies to a person on a date, if any. Personal marks win over holidays. */
function dayOff(days, userId, date) {
  return days.find((day) => day.date === date && day.userId === userId) || days.find((day) => day.date === date && day.kind === "holiday") || null;
}

/**
 * The reports a person owes on a date. A half day keeps only the reports due before 2 pm
 * (morning work) — the rest are excused. Leave and holidays excuse every report.
 */
/**
 * The schedule as it stood on a date. A change applies from the day it is made; `past` keeps the
 * earlier versions as { from, to, active, slots, workdays }, so old days keep the reports they had.
 */
function scheduleOn(schedule, date) {
  if (!schedule) return null;
  if (!schedule.from || date >= schedule.from) return schedule;
  const old = (schedule.past || []).find((entry) => date >= entry.from && date <= entry.to);
  return old ? { ...schedule, ...old, changedAt: null, previousKeys: null } : { ...schedule, active: false };
}

/** Whether reports are owed at all on a date: schedule on, started, and a working day. */
function isWorkday(schedule, date) {
  const version = scheduleOn(schedule, date);
  return Boolean(version?.active) && !(schedule.since && date < schedule.since) && (version.workdays || []).includes(weekdayOf(date));
}

function slotsFor(schedule, date, days, userId) {
  const version = scheduleOn(schedule, date);
  if (!version?.slots?.length) return [];
  // Reports are owed from the day the schedule was set, not before.
  if (!isWorkday(schedule, date)) return [];
  const off = dayOff(days, userId, date);
  if (off && off.kind !== "half") return [];
  let slots = version.slots;
  // On the day of a change, a report the change added after its deadline had passed is not owed.
  if (version.changedAt && date === version.from && Array.isArray(version.previousKeys)) {
    const changedAt = new Date(version.changedAt);
    slots = slots.filter((slot) => version.previousKeys.includes(slot.key) || officeInstant(date, slot.due) >= changedAt);
  }
  if (off?.kind === "half") return slots.filter((slot) => slot.due < "14:00");
  return slots;
}

/**
 * Where one report stands.
 *   done      sent by its deadline (plus the grace minutes)
 *   late      sent after it
 *   missed    not sent and the deadline has passed
 *   due       not sent, the deadline is within `remindBeforeMinutes`, or now
 *   upcoming  not sent, later today or on a later day
 */
function slotState({ slot, date, report, now = new Date(), settings = DEFAULT_SETTINGS }) {
  const dueAt = officeInstant(date, slot.due);
  const closesAt = new Date(dueAt.getTime() + settings.graceMinutes * 60000);
  const remindAt = new Date(dueAt.getTime() - settings.remindBeforeMinutes * 60000);
  if (report) return { state: new Date(report.submittedAt) <= closesAt ? "done" : "late", dueAt, closesAt, remindAt };
  if (now > closesAt) return { state: "missed", dueAt, closesAt, remindAt };
  if (now >= remindAt) return { state: "due", dueAt, closesAt, remindAt };
  return { state: "upcoming", dueAt, closesAt, remindAt };
}

/** A person's report slots for one date with their state and report. */
function dayBoard({ schedule, date, reports, days, userId, now = new Date(), settings = DEFAULT_SETTINGS }) {
  const byKey = new Map(reports.filter((report) => report.userId === userId && report.date === date).map((report) => [report.slot, report]));
  const off = dayOff(days, userId, date);
  const owed = slotsFor(schedule, date, days, userId);
  const owedKeys = new Set(owed.map((slot) => slot.key));
  // That day's slots, plus any report sent for a slot the schedule has since dropped.
  const listed = [...(scheduleOn(schedule, date)?.slots || [])];
  for (const report of byKey.values()) {
    if (!listed.some((slot) => slot.key === report.slot)) listed.push({ key: report.slot, label: report.slotLabel, due: report.due, kind: report.kind });
  }
  listed.sort((a, b) => a.due.localeCompare(b.due));
  const slots = listed.filter((slot) => owedKeys.has(slot.key) || byKey.has(slot.key)).map((slot) => {
    const report = byKey.get(slot.key) || null;
    const excused = !owedKeys.has(slot.key);
    const timing = slotState({ slot, date, report, now, settings });
    return { ...slot, ...timing, state: excused && !report ? "off" : timing.state, report };
  });
  const workday = isWorkday(schedule, date);
  return { date, off: off ? { kind: off.kind, label: DAY_LABELS[off.kind], note: off.note || "" } : null, workday, slots };
}

function cleanReport(input, kind) {
  if (!input || typeof input !== "object") throw bad("Send the report as an object.");
  const fields = REPORT_FIELDS[kind];
  if (!fields) throw bad("Unknown report.");
  const answers = {};
  for (const field of fields) answers[field.key] = text(input.answers?.[field.key], LIMITS.reportField, field.label, { required: field.required });
  let hours = null;
  if (kind === "end" && input.hours != null && input.hours !== "") {
    if (typeof input.hours !== "number" || !Number.isFinite(input.hours) || input.hours < 0 || input.hours > LIMITS.hours) throw bad(`Hours worked must be between 0 and ${LIMITS.hours}.`);
    hours = Math.round(input.hours * 4) / 4;
  }
  const taskUpdates = input.taskUpdates ?? [];
  if (!Array.isArray(taskUpdates) || taskUpdates.length > 30) throw bad("Too many task updates in one report.");
  const updates = taskUpdates.map((update) => {
    if (!isObjectId(String(update?.taskId))) throw bad("A task in this report no longer exists.");
    return { taskId: String(update.taskId), status: oneOf(update.status, STATUSES, "task status") };
  });
  return { answers, hours, taskUpdates: updates };
}

function cleanDay(input, { canManage, userId }) {
  if (!input || typeof input !== "object") throw bad("Send the day as an object.");
  if (!isDate(input.date)) throw bad("Choose a valid date.");
  const kind = oneOf(input.kind, DAY_KINDS, "kind of day");
  if (kind === "holiday" && !canManage) throw new TaskError(403, "Only people who can manage Tasks can add holidays.");
  const target = kind === "holiday" ? null : String(input.userId || userId);
  if (target && target !== userId && !canManage) throw new TaskError(403, "You can only mark your own leave.");
  if (target && !isObjectId(target)) throw bad("Choose a person from the list.");
  return { date: input.date, kind, userId: target, note: text(input.note, LIMITS.note, "Note") };
}

// ---------- month end ----------

/**
 * One person's month in numbers. Reports count only days up to `now`; tasks count
 * those due or finished in the month.
 */
function monthSummary({ userId, month, tasks, reports, schedule, days, now = new Date(), settings = DEFAULT_SETTINGS }) {
  const today = officeClock(now).date;
  const mine = tasks.filter((task) => (task.assignees || []).some((person) => person.id === userId));
  const finished = mine.filter((task) => task.status === "done" && task.completedAt && officeClock(new Date(task.completedAt)).date.startsWith(month));
  const dueInMonth = mine.filter((task) => task.dueDate?.startsWith(month) && task.status !== "cancelled");
  const onTime = finished.filter(finishedOnTime).length;
  const overdueOpen = mine.filter((task) => isOverdue(task, now)).length;
  const missedDeadlines = dueInMonth.filter((task) => (task.status === "done" ? !finishedOnTime(task) : dueInstant(task) < now)).length;

  let expected = 0; let sent = 0; let late = 0; let missed = 0; let leaveDays = 0; let halfDays = 0; let hours = 0;
  for (const date of monthDates(month)) {
    if (date > today) break;
    const off = dayOff(days, userId, date);
    if (off && isWorkday(schedule, date)) {
      if (off.kind === "leave") leaveDays += 1;
      if (off.kind === "half") halfDays += 1;
    }
    const board = dayBoard({ schedule, date, reports, days, userId, now, settings });
    for (const slot of board.slots) {
      if (slot.state === "off") continue;
      if (slot.state === "upcoming" || slot.state === "due") continue;
      expected += 1;
      if (slot.state === "done") sent += 1;
      if (slot.state === "late") { sent += 1; late += 1; }
      if (slot.state === "missed") missed += 1;
    }
    for (const report of reports) if (report.userId === userId && report.date === date && report.hours) hours += report.hours;
  }
  return {
    userId, month,
    tasks: { finished: finished.length, onTime, late: finished.length - onTime, dueInMonth: dueInMonth.length, missedDeadlines, overdueOpen,
      onTimeRate: finished.length ? Math.round((onTime / finished.length) * 100) : null },
    reports: { expected, sent, onTime: sent - late, late, missed, rate: expected ? Math.round(((sent - late) / expected) * 100) : null },
    leaveDays, halfDays, hours: Math.round(hours * 4) / 4,
  };
}

function cleanReview(input) {
  if (!input || typeof input !== "object") throw bad("Send the review as an object.");
  const rating = input.rating;
  if (rating != null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) throw bad("Rating must be 1 to 5.");
  return {
    rating: rating ?? null,
    strengths: text(input.strengths, LIMITS.remarks, "What went well"),
    improve: text(input.improve, LIMITS.remarks, "What to improve"),
    goals: text(input.goals, LIMITS.remarks, "Goals for next month"),
  };
}

module.exports = {
  TaskError, TIME_ZONE, STATUSES, OPEN_STATUSES, STATUS_LABELS, PRIORITIES, REPEATS, LIMITS, SLOT_KINDS, REPORT_FIELDS, TEMPLATES,
  DEFAULT_SETTINGS, DAY_KINDS, DAY_LABELS, isObjectId, isDate, isMonth, isTime, atLeast, text, officeClock, officeInstant, weekdayOf,
  addDays, monthOf, monthDates, timeLabel, cleanTask, cleanChecklist, canSeeTask, taskRights, PROGRESS_FIELDS, assertCanAssign,
  canDeleteTask, dueInstant, isOpen, isOverdue, finishedOnTime, nextDueDate, cleanSchedule, cleanSettings, dayOff, slotsFor, scheduleOn, nextSchedule,
  slotState, dayBoard, cleanReport, cleanDay, monthSummary, cleanReview, idOf,
};
