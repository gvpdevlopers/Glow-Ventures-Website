const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const net = require("node:net");
const { existsSync } = require("node:fs");
const { spawn } = require("node:child_process");
const express = require("express");
const mongoose = require("mongoose");
const requireModule = require("../middleware/requireModule");
const { getModule } = require("../modules/registry");
const { moduleLevel } = require("../utils/moduleAccess");
const R = require("../modules/tasks/rules");
const { createTasksRouter } = require("../modules/tasks");
const { createMongoStore } = require("../modules/tasks/store");

const executable = [process.env.SERVICE_ACCESS_TEST_MONGOD, "C:/Program Files/MongoDB/Server/8.0/bin/mongod.exe", "/usr/bin/mongod"].filter(Boolean).find(existsSync);

const person = (id, name, level) => ({ _id: id, name, role: "employee", isActive: true, modules: level ? [{ key: "tasks", level }] : [] });
const boss = { _id: "a00000000000000000000001", name: "Boss", role: "admin", isOwner: true, isActive: true };
const hr = person("a00000000000000000000002", "Anita HR", "manage");
const lead = person("a00000000000000000000003", "Lalit Lead", "edit");
const ravi = person("a00000000000000000000004", "Ravi", "view");
const sana = person("a00000000000000000000005", "Sana", "view");
const outsider = person("a00000000000000000000006", "Content Only", null);
const everyone = [boss, hr, lead, ravi, sana, outsider];

// ---------- rules ----------

test("Team Tasks is an active module with its own database", () => {
  const module = getModule("tasks");
  assert.equal(module.status, "active");
  assert.equal(module.dbEnv, "MONGODB_URI_TASKS");
  assert.equal(moduleLevel(boss, "tasks"), "manage");
  assert.equal(moduleLevel(outsider, "tasks"), null);
});

test("office time is India time", () => {
  // 18:29 UTC on 31 Dec is 23:59 in India; 18:30 UTC is already 1 Jan there.
  assert.deepEqual(R.officeClock(new Date("2026-12-31T18:29:00Z")), { date: "2026-12-31", minutes: 23 * 60 + 59, weekday: 4 });
  assert.equal(R.officeClock(new Date("2026-12-31T18:30:00Z")).date, "2027-01-01");
  assert.equal(R.officeInstant("2026-12-24", "11:00").toISOString(), "2026-12-24T05:30:00.000Z");
  assert.equal(R.timeLabel("16:30"), "4:30 pm");
  assert.equal(R.timeLabel("00:05"), "12:05 am");
  assert.equal(R.timeLabel("12:00"), "12:00 pm");
});

test("a report is due before its deadline, late after the grace minutes, missed when never sent", () => {
  const slot = { key: "start", label: "Day start", due: "11:00", kind: "start" };
  const at = (time) => R.officeInstant("2026-12-24", time);
  const state = (now, report = null) => R.slotState({ slot, date: "2026-12-24", report, now }).state;
  assert.equal(state(at("10:00")), "upcoming");
  assert.equal(state(at("10:46")), "due");
  assert.equal(state(at("11:14")), "due");
  assert.equal(state(at("11:16")), "missed");
  assert.equal(state(at("12:00"), { submittedAt: at("11:15") }), "done");
  assert.equal(state(at("12:00"), { submittedAt: at("11:16") }), "late");
});

test("leave excuses every report, a half day keeps the morning ones, holidays apply to everyone", () => {
  const schedule = { active: true, slots: R.TEMPLATES.four, workdays: [1, 2, 3, 4, 5, 6] };
  const user = ravi._id;
  assert.equal(R.slotsFor(schedule, "2026-12-24", [], user).length, 4);
  assert.equal(R.slotsFor(schedule, "2026-12-27", [], user).length, 0, "Sunday is not a workday");
  assert.equal(R.slotsFor(schedule, "2026-12-24", [{ date: "2026-12-24", userId: user, kind: "leave" }], user).length, 0);
  assert.deepEqual(R.slotsFor(schedule, "2026-12-24", [{ date: "2026-12-24", userId: user, kind: "half" }], user).map((slot) => slot.key), ["start", "lunch"]);
  assert.equal(R.slotsFor(schedule, "2026-12-24", [{ date: "2026-12-24", userId: null, kind: "holiday" }], user).length, 0);
  const board = R.dayBoard({ schedule, date: "2026-12-24", reports: [], days: [{ date: "2026-12-24", userId: user, kind: "half" }], userId: user, now: R.officeInstant("2026-12-24", "20:00") });
  assert.deepEqual(board.slots.map((slot) => slot.state), ["missed", "missed"]);
  assert.equal(board.off.label, "Half day");
});

test("schedules come from the two- or four-report templates, or a custom list sorted by time", () => {
  assert.equal(R.cleanSchedule({ template: "two" }).slots.length, 2);
  assert.equal(R.cleanSchedule({ template: "four" }).slots.length, 4);
  const custom = R.cleanSchedule({ slots: [{ label: "Evening wrap", due: "19:00", kind: "end" }, { label: "Morning plan", due: "10:45", kind: "start" }], workdays: [1, 2, 3, 4, 5] });
  assert.deepEqual(custom.slots.map((slot) => slot.label), ["Morning plan", "Evening wrap"]);
  assert.equal(custom.template, "custom");
  assert.throws(() => R.cleanSchedule({ slots: [] }), /at least one/);
  assert.throws(() => R.cleanSchedule({ slots: [{ label: "X", due: "25:00", kind: "end" }] }), /time/);
  assert.throws(() => R.cleanSchedule({ template: "two", workdays: [] }), /working day/);
});

test("task fields are checked: title, dates, links, labels and limits", () => {
  const task = R.cleanTask({ title: "  Write the blog  ", dueDate: "2026-12-31", labels: ["SEO", "seo", "Blog"], links: [{ url: "https://docs.google.com/x", label: "Brief" }] });
  assert.equal(task.title, "Write the blog");
  assert.deepEqual(task.labels, ["seo", "blog"]);
  assert.equal(task.priority, "normal");
  assert.equal(task.status, "todo");
  assert.throws(() => R.cleanTask({ title: "" }), /Title is required/);
  assert.throws(() => R.cleanTask({ title: "x", dueDate: "2026-02-30" }), /due date/);
  assert.throws(() => R.cleanTask({ title: "x", links: [{ url: "javascript:alert(1)" }] }), /http/);
  assert.throws(() => R.cleanTask({ title: "x", dueTime: "10:00" }), /due date before a due time/);
  assert.throws(() => R.cleanTask({ title: "x".repeat(161) }), /at most 160/);
  assert.throws(() => R.cleanTask({ title: "x", priority: "critical" }), /priority/);
});

test("repeating tasks move to the next workday, week or month", () => {
  assert.equal(R.nextDueDate("2026-12-26", { every: "daily" }, "2026-12-26"), "2026-12-28", "Saturday's daily task comes back on Monday");
  assert.equal(R.nextDueDate("2026-12-24", { every: "weekly" }, "2026-12-24"), "2026-12-31");
  assert.equal(R.nextDueDate("2027-01-31", { every: "monthly" }, "2027-01-31"), "2027-02-28");
  assert.equal(R.nextDueDate("2026-11-01", { every: "weekly" }, "2026-12-24"), "2026-12-27", "a late finish does not leave the next copy in the past");
  assert.equal(R.nextDueDate("2026-12-24", null, "2026-12-24"), null);
});

test("the month summary counts finished tasks, report timeliness and leave", () => {
  const userId = ravi._id;
  const schedule = { active: true, slots: R.TEMPLATES.two, workdays: [1, 2, 3, 4, 5, 6] };
  const me = [{ id: userId, name: "Ravi" }];
  const tasks = [
    { assignees: me, status: "done", dueDate: "2026-12-10", completedAt: R.officeInstant("2026-12-09", "15:00") },
    { assignees: me, status: "done", dueDate: "2026-12-10", completedAt: R.officeInstant("2026-12-11", "15:00") },
    { assignees: me, status: "in_progress", dueDate: "2026-12-02" },
  ];
  // 1–3 December (Tue–Thu): two reports a day. On the 1st both on time, on the 2nd one late and one missed, the 3rd on leave.
  const report = (date, slot, time) => ({ userId, date, slot, submittedAt: R.officeInstant(date, time), hours: slot === "eod" ? 8 : null });
  const reports = [report("2026-12-01", "start", "10:50"), report("2026-12-01", "eod", "19:30"), report("2026-12-02", "start", "12:00")];
  const days = [{ date: "2026-12-03", userId, kind: "leave" }];
  const summary = R.monthSummary({ userId, month: "2026-12", tasks, reports, schedule, days, now: R.officeInstant("2026-12-03", "21:00") });
  assert.deepEqual(summary.tasks, { finished: 2, onTime: 1, late: 1, dueInMonth: 3, missedDeadlines: 2, overdueOpen: 1, onTimeRate: 50 });
  assert.deepEqual(summary.reports, { expected: 4, sent: 3, onTime: 2, late: 1, missed: 1, rate: 50 });
  assert.equal(summary.leaveDays, 1);
  assert.equal(summary.hours, 8);
});

test("changing a schedule keeps earlier days as they were and doesn't make instant misses", () => {
  const userId = ravi._id;
  const two = R.cleanSchedule({ template: "two" });
  const four = R.cleanSchedule({ template: "four" });
  // Set up on 1 December at 10:00, switched to four reports on Thursday 3 December at 18:00.
  const first = { ...R.nextSchedule(null, two, R.officeInstant("2026-12-01", "10:00")), _id: userId };
  const changed = { ...R.nextSchedule(first, four, R.officeInstant("2026-12-03", "18:00")), _id: userId };
  assert.equal(changed.since, "2026-12-01");
  assert.deepEqual(changed.past.map(({ from, to }) => [from, to]), [["2026-12-01", "2026-12-02"]]);
  assert.deepEqual(R.slotsFor(changed, "2026-12-02", [], userId).map((slot) => slot.key), ["start", "eod"]);
  // On the 3rd the new lunch and mid-day reports were already past at 18:00: not owed that day.
  assert.deepEqual(R.slotsFor(changed, "2026-12-03", [], userId).map((slot) => slot.key), ["start", "eod"]);
  assert.deepEqual(R.slotsFor(changed, "2026-12-04", [], userId).map((slot) => slot.key), ["start", "lunch", "mid", "eod"]);
  // A second change the same day keeps the morning's starting point.
  const again = R.nextSchedule(changed, four, R.officeInstant("2026-12-03", "18:30"));
  assert.deepEqual(again.previousKeys, ["start", "eod"]);
  assert.equal(again.past.length, 1);

  const report = (date, slot, time) => ({ userId, date, slot, slotLabel: slot, due: "11:00", kind: "start", submittedAt: R.officeInstant(date, time) });
  const reports = ["2026-12-01", "2026-12-02", "2026-12-03"].flatMap((date) => [report(date, "start", "10:50"), report(date, "eod", "19:30")]);
  const summary = R.monthSummary({ userId, month: "2026-12", tasks: [], reports, schedule: changed, days: [], now: R.officeInstant("2026-12-03", "21:00") });
  assert.deepEqual(summary.reports, { expected: 6, sent: 6, onTime: 6, late: 0, missed: 0, rate: 100 });

  // A report sent for a slot the schedule later dropped still shows on its day.
  const custom = R.nextSchedule(changed, R.cleanSchedule({ template: "custom", slots: [{ label: "Wrap up", due: "18:00", kind: "end" }] }), R.officeInstant("2026-12-05", "09:00"));
  const board = R.dayBoard({ schedule: custom, date: "2026-12-04", reports: [report("2026-12-04", "lunch", "13:00")], days: [], userId, now: R.officeInstant("2026-12-05", "10:00") });
  assert.deepEqual(board.slots.map((slot) => slot.key), ["start", "lunch", "mid", "eod"]);
  assert.equal(board.slots.find((slot) => slot.key === "lunch").report.slot, "lunch");
});

test("who may do what with a task", () => {
  const task = { assignees: [{ id: ravi._id }], createdBy: { id: lead._id } };
  assert.equal(R.taskRights(task, ravi, "view"), "progress");
  assert.equal(R.taskRights(task, sana, "view"), null);
  assert.equal(R.taskRights(task, lead, "edit"), "all");
  assert.equal(R.canSeeTask(task, sana, "view"), false);
  assert.equal(R.canSeeTask(task, hr, "manage"), true);
  assert.throws(() => R.assertCanAssign([sana._id], ravi, "view"), /can give tasks to others/);
  assert.doesNotThrow(() => R.assertCanAssign([ravi._id], ravi, "view"));
  assert.equal(R.canDeleteTask(task, ravi, "view"), false);
  assert.equal(R.canDeleteTask(task, lead, "edit"), true);
  assert.throws(() => R.cleanDay({ date: "2026-12-25", kind: "holiday" }, { canManage: false, userId: ravi._id }), /can manage Tasks/);
  assert.throws(() => R.cleanDay({ date: "2026-12-25", kind: "leave", userId: sana._id }, { canManage: false, userId: ravi._id }), /own leave/);
});

// ---------- API against a real, disposable MongoDB ----------

async function waitForMongod(child, port, logFile, timeoutMs = 60000) {
  const started = Date.now();
  const accepts = () => new Promise((resolve) => {
    const socket = net.connect(port, "127.0.0.1", () => { socket.end(); resolve(true); });
    socket.on("error", () => resolve(false));
  });
  while (Date.now() - started < timeoutMs) {
    if (child.exitCode !== null) break;
    if (await accepts()) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  const log = await fs.readFile(logFile, "utf8").catch(() => "");
  const errors = log.split("\n").filter((line) => /"s":"[EF]"/.test(line)).slice(-3).join("\n");
  throw new Error(`The test MongoDB didn't start (${child.exitCode === null ? `not listening after ${timeoutMs} ms` : `exited with ${child.exitCode}`}).${errors ? `\n${errors}` : ""}`);
}

async function startMongo(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "tasks-test-"));
  const listener = net.createServer().listen(0, "127.0.0.1");
  await new Promise((resolve) => listener.once("listening", resolve));
  const port = listener.address().port;
  await new Promise((resolve) => listener.close(resolve));
  const child = spawn(executable, ["--dbpath", directory, "--bind_ip", "127.0.0.1", "--port", String(port), "--quiet", "--logpath", path.join(directory, "mongod.log")], { windowsHide: true, stdio: "ignore" });
  t.after(async () => {
    child.kill();
    await new Promise((resolve) => { if (child.exitCode !== null) resolve(); else child.once("exit", resolve); });
    await fs.rm(directory, { recursive: true, force: true }).catch(() => {});
  });
  // mongod can take well over 10 seconds to start on Windows: wait for it rather than guess.
  await waitForMongod(child, port, path.join(directory, "mongod.log"));
  const connection = mongoose.createConnection(`mongodb://127.0.0.1:${port}/tasks_test?directConnection=true`, { serverSelectionTimeoutMS: 20000 });
  await connection.asPromise();
  t.after(() => connection.close());
  return connection;
}

async function serve(t, connection, clock) {
  const app = express();
  const logged = [];
  let user = null;
  app.use("/api/m/tasks", (req, res, next) => { req.user = user; next(); }, requireModule("tasks", "view"), createTasksRouter({
    store: createMongoStore(() => connection), listPeople: async () => everyone, levelOf: (who) => moduleLevel(who, "tasks"),
    logActivity: async (req, entry) => { logged.push({ actor: req.user.name, ...entry }); }, now: () => clock.now,
  }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/api/m/tasks`;
  const call = async (who, method, url, body) => {
    user = who;
    const response = await fetch(`${base}${url}`, { method, headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
    const type = response.headers.get("content-type") || "";
    return { status: response.status, body: type.includes("json") ? await response.json() : await response.text() };
  };
  return { call, logged };
}

test("Team Tasks API: tasks, reports, team view, reminders and month end", { skip: executable ? false : "Local mongod unavailable", timeout: 180000 }, async (t) => {
  const connection = await startMongo(t);
  const clock = { now: R.officeInstant("2026-12-24", "10:00") };
  const { call, logged } = await serve(t, connection, clock);

  // Access: no module, no entry; everyone with it can open it.
  assert.equal((await call(outsider, "GET", "/bootstrap")).status, 403);
  const boot = await call(ravi, "GET", "/bootstrap");
  assert.equal(boot.status, 200);
  assert.equal(boot.body.me.level, "view");
  assert.ok(!boot.body.people.some((entry) => entry.id === outsider._id), "people without the module can't be given tasks");
  assert.equal(boot.body.today, "2026-12-24");

  // A lead gives Ravi a task; Ravi can't give one to Sana.
  const created = await call(lead, "POST", "/tasks", { title: "Publish the December case study", assigneeIds: [ravi._id], priority: "high", dueDate: "2026-12-24", dueTime: "18:00", checklist: [{ text: "Draft" }, { text: "Images" }], labels: ["Content"] });
  assert.equal(created.status, 201);
  const task = created.body.task;
  assert.equal(task.label, "T-1");
  assert.deepEqual(logged.at(-1).details.to, ["Ravi"]);
  assert.equal((await call(ravi, "POST", "/tasks", { title: "Help Sana", assigneeIds: [sana._id] })).status, 403);
  const own = await call(ravi, "POST", "/tasks", { title: "Tidy my notes" });
  assert.equal(own.status, 201);
  assert.deepEqual(own.body.task.assignees.map((entry) => entry.id), [ravi._id], "a task with nobody chosen is the maker's own");
  // A task can't start out blocked without saying what it is waiting on; nothing is created.
  assert.equal((await call(ravi, "POST", "/tasks", { title: "Waiting on logos", status: "blocked" })).status, 400);

  // Visibility: Ravi sees his, Sana sees none of them, leads see the team.
  assert.equal((await call(ravi, "GET", "/tasks")).body.tasks.length, 2);
  assert.equal((await call(sana, "GET", "/tasks")).body.tasks.length, 0);
  assert.equal((await call(sana, "GET", `/tasks/${task._id}`)).status, 404);
  assert.equal((await call(sana, "GET", "/tasks?scope=team")).status, 403);
  assert.equal((await call(lead, "GET", "/tasks?scope=team")).body.tasks.length, 2);
  assert.equal((await call(lead, "GET", "/tasks?scope=team&q=T-1")).body.tasks.length, 1);

  // Ravi moves his task along but can't rename it; stale versions are refused.
  assert.equal((await call(ravi, "PATCH", `/tasks/${task._id}`, { version: task.version, title: "Renamed" })).status, 403);
  const started = await call(ravi, "PATCH", `/tasks/${task._id}`, { version: task.version, status: "in_progress" });
  assert.equal(started.status, 200);
  assert.equal(started.body.task.status, "in_progress");
  assert.equal((await call(ravi, "PATCH", `/tasks/${task._id}`, { version: task.version, status: "review" })).status, 409);
  assert.equal((await call(ravi, "PATCH", `/tasks/${task._id}`, { version: started.body.task.version, status: "blocked" })).status, 400, "blocking needs a reason");
  const checked = await call(ravi, "PATCH", `/tasks/${task._id}`, { version: started.body.task.version, checklist: [{ ...task.checklist[0], done: true }, task.checklist[1]] });
  assert.equal(checked.body.task.checklistDone, 1);
  assert.equal(checked.body.task.checklist[0].doneBy.name, "Ravi");
  assert.equal((await call(lead, "POST", `/tasks/${task._id}/comments`, { text: "Use the new header image." })).status, 201);
  // @mentions reach people who can open the task (HR manages Tasks); Sana can't see it, so she isn't mentioned.
  const asked = await call(ravi, "POST", `/tasks/${task._id}/comments`, { text: "@Anita HR can you approve the images? cc @Sana" });
  assert.deepEqual(asked.body.entry.mentions.map((entry) => entry.name), ["Anita HR"]);
  assert.ok((await call(hr, "GET", "/notifications")).body.items.some((item) => item.title === "Ravi mentioned you on T-1"));
  assert.ok(!(await call(sana, "GET", "/notifications")).body.items.some((item) => /T-1/.test(item.title)));
  const detail = await call(ravi, "GET", `/tasks/${task._id}`);
  assert.deepEqual(detail.body.task.updates.map((entry) => entry.kind), ["created", "status", "checklist", "comment", "comment"]);

  // A daily repeating task makes its next copy when it is done.
  const daily = await call(lead, "POST", "/tasks", { title: "Check the inbox", assigneeIds: [sana._id], dueDate: "2026-12-26", repeat: "daily" });
  const done = await call(sana, "PATCH", `/tasks/${daily.body.task._id}`, { version: 1, status: "done" });
  assert.equal(done.body.task.status, "done");
  const sanaOpen = (await call(sana, "GET", "/tasks")).body.tasks;
  assert.equal(sanaOpen.length, 1);
  assert.equal(sanaOpen[0].dueDate, "2026-12-28", "Saturday's copy comes back on Monday");
  assert.equal((await call(sana, "PATCH", `/tasks/${daily.body.task._id}`, { version: done.body.task.version, status: "todo" })).status, 200);
  assert.equal((await call(sana, "PATCH", `/tasks/${daily.body.task._id}`, { version: done.body.task.version + 1, status: "done" })).status, 200);
  assert.equal((await call(sana, "GET", "/tasks")).body.tasks.length, 1, "finishing again does not make a second copy");

  // Deleting: Ravi can't delete what his lead gave him; the lead can.
  assert.equal((await call(ravi, "DELETE", `/tasks/${task._id}`)).status, 403);
  assert.equal((await call(ravi, "DELETE", `/tasks/${own.body.task._id}`)).status, 204);

  // Schedules: only HR or the boss set them. Ravi sends four reports, Sana two.
  assert.equal((await call(lead, "PUT", `/schedules/${ravi._id}`, { template: "four" })).status, 403);
  assert.equal((await call(hr, "PUT", `/schedules/${ravi._id}`, { template: "four" })).status, 200);
  assert.equal((await call(hr, "PUT", `/schedules/${sana._id}`, { template: "two" })).status, 200);
  assert.equal((await call(hr, "PUT", `/schedules/${outsider._id}`, { template: "two" })).status, 404);

  // 10:00: nothing due yet. Ravi sends his day start report and moves a task with it.
  let day = await call(ravi, "GET", "/day");
  assert.deepEqual(day.body.slots.map((slot) => slot.state), ["upcoming", "upcoming", "upcoming", "upcoming"]);
  assert.equal(day.body.tasks.length, 1);
  assert.equal((await call(ravi, "PUT", "/reports/2026-12-24/start", { answers: {} })).status, 400, "the main question is required");
  const sent = await call(ravi, "PUT", "/reports/2026-12-24/start", { answers: { summary: "Finish the case study draft" }, taskUpdates: [{ taskId: task._id, status: "review" }] });
  assert.equal(sent.status, 201);
  assert.equal(sent.body.report.taskUpdates[0].to, "review");
  assert.equal((await call(ravi, "PUT", "/reports/2026-12-25/start", { answers: { summary: "x" } })).status, 400, "not for tomorrow");
  assert.equal((await call(ravi, "PUT", "/reports/2026-12-24/nope", { answers: { summary: "x" } })).status, 400);
  assert.equal((await call(lead, "PUT", "/reports/2026-12-24/start", { answers: { summary: "x" } })).status, 400, "no schedule, no report");

  // 11:20: Sana missed her day start. She sees it, her lead sees it, the lead nudges her.
  clock.now = R.officeInstant("2026-12-24", "11:20");
  const sanaBell = (await call(sana, "GET", "/notifications")).body.items;
  assert.ok(sanaBell.some((item) => item.title === "You missed the Day start report"));
  const leadBell = (await call(lead, "GET", "/notifications")).body.items;
  assert.ok(leadBell.some((item) => item.title === "Sana missed the Day start report"));
  assert.equal((await call(ravi, "GET", "/team")).status, 403);
  const team = await call(lead, "GET", "/team");
  assert.equal(team.status, 200);
  const sanaRow = team.body.people.find((entry) => entry.id === sana._id);
  assert.deepEqual(sanaRow.slots.map((slot) => slot.state), ["missed", "upcoming"]);
  assert.equal(team.body.totals.missed, 1);
  assert.equal((await call(lead, "POST", "/nudges", { userId: sana._id, slot: "start", text: "Please send your plan" })).status, 201);
  assert.equal((await call(lead, "POST", "/nudges", { userId: sana._id, slot: "start" })).status, 429);
  assert.ok((await call(sana, "GET", "/notifications")).body.items.some((item) => item.title === "Lalit Lead asked for your report"));

  // Sana sends it late; the lead replies; Sana hears about it.
  const late = await call(sana, "PUT", "/reports/2026-12-24/start", { answers: { summary: "Inbox and outreach" } });
  assert.equal(late.status, 201);
  day = await call(sana, "GET", "/day");
  assert.equal(day.body.slots[0].state, "late");
  // The reminder was answered: My day and the bell stop showing it.
  assert.deepEqual(day.body.nudges, []);
  assert.ok(!(await call(sana, "GET", "/notifications")).body.items.some((item) => item.title === "Lalit Lead asked for your report"));
  const reply = await call(lead, "POST", `/reports/${encodeURIComponent(late.body.report._id)}/comments`, { text: "Thanks, send it by 11 tomorrow." });
  assert.equal(reply.body.report.reviewedBy.name, "Lalit Lead");
  assert.equal((await call(ravi, "POST", `/reports/${encodeURIComponent(late.body.report._id)}/comments`, { text: "hi" })).status, 403);
  assert.ok((await call(sana, "GET", "/notifications")).body.items.some((item) => item.title === "Lalit Lead replied to your Day start report"));
  assert.equal((await call(ravi, "GET", `/reports?user=${sana._id}`)).status, 403);
  assert.equal((await call(lead, "GET", "/reports?user=all")).body.reports.length, 2);

  // Leave: Ravi marks tomorrow; HR adds a holiday; Ravi can't add holidays or someone else's leave.
  assert.equal((await call(ravi, "POST", "/days", { date: "2026-12-26", kind: "leave", note: "Family function" })).status, 201);
  assert.equal((await call(ravi, "POST", "/days", { date: "2026-12-26", kind: "leave" })).status, 409);
  assert.equal((await call(ravi, "POST", "/days", { date: "2026-12-25", kind: "holiday" })).status, 403);
  assert.equal((await call(ravi, "POST", "/days", { date: "2026-12-26", kind: "leave", userId: sana._id })).status, 403);
  assert.equal((await call(hr, "POST", "/days", { date: "2026-12-25", kind: "holiday", note: "Christmas" })).status, 201);
  clock.now = R.officeInstant("2026-12-25", "21:00");
  assert.equal((await call(sana, "GET", "/day")).body.slots.length, 0, "no reports on a holiday");

  // Month end: numbers, a review by HR, Ravi's own note, the CSV.
  clock.now = R.officeInstant("2026-12-24", "21:00");
  const month = await call(lead, "GET", "/month?month=2026-12");
  const raviMonth = month.body.people.find((entry) => entry.userId === ravi._id);
  assert.deepEqual({ expected: raviMonth.reports.expected, sent: raviMonth.reports.sent, missed: raviMonth.reports.missed }, { expected: 4, sent: 1, missed: 3 });
  assert.equal((await call(ravi, "GET", "/month?month=2026-12")).body.people.length, 1, "a team member sees only their own month");
  assert.equal((await call(lead, "PUT", `/month/2026-12/reviews/${ravi._id}`, { rating: 4 })).status, 403);
  assert.equal((await call(hr, "PUT", `/month/2026-12/reviews/${hr._id}`, { rating: 5 })).status, 403, "nobody reviews themselves");
  assert.equal((await call(hr, "PUT", `/month/2026-12/reviews/${ravi._id}`, { rating: 6 })).status, 400);
  assert.equal((await call(hr, "PUT", `/month/2026-12/reviews/${ravi._id}`, { rating: 4, strengths: "=HYPERLINK(\"x\")", goals: "Send reports on time" })).status, 200);
  assert.equal((await call(ravi, "PUT", "/month/2026-12/self", { note: "Learnt a lot about case studies." })).status, 200);
  const csv = await call(lead, "GET", "/month/2026-12/export");
  assert.equal(csv.status, 200);
  assert.match(csv.body, /Ravi,/);
  assert.match(csv.body, /"'=HYPERLINK\(""x""\)"/, "formulas are neutralised in the file");
  assert.match(csv.body, /Learnt a lot about case studies\./);
  assert.equal((await call(ravi, "GET", "/month/2026-12/export")).status, 403);

  // Home figures.
  const summary = (await call(lead, "GET", "/summary")).body.summary;
  assert.equal(typeof summary.teamMissed, "number");
  assert.equal((await call(ravi, "GET", "/summary")).body.summary.teamMissed, undefined);
});

test("without its database Team Tasks answers that it is not set up", async (t) => {
  const app = express();
  app.use("/api/m/tasks", (req, res, next) => { req.user = ravi; next(); }, createTasksRouter({
    store: createMongoStore(() => null), listPeople: async () => everyone, levelOf: (who) => moduleLevel(who, "tasks"),
  }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/m/tasks/bootstrap`);
  assert.equal(response.status, 503);
  assert.match((await response.json()).message, /MONGODB_URI_TASKS/);
});
