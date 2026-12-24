const PlatformTask = require("../models/PlatformTask");
const { sendCsv, dateOnly } = require("../utils/csv");
const { InputError, PLATFORM_NAMES, isId, text, platform: readPlatform, answerError } = require("../utils/validate");

// Daily tasks the team works through. Managers add and remove them; everyone reads.
const MAX_BULK = 200;
const sameText = { locale: "en", strength: 2 };

const readTask = (value) => text(value, "Task", { max: 300 });

/** POST /platform-tasks: one task ({ keywordOrTask, platform }) or many ({ tasks: [...], platform }). */
exports.createTask = async (req, res) => {
  try {
    const platform = readPlatform(req.body?.platform);
    const title = text(req.body?.title, "Title", { max: 120, optional: true }) || "Daily task";
    const category = text(req.body?.category, "Category", { max: 60, optional: true }) || "general";
    if (Array.isArray(req.body?.tasks)) return addMany(req, res, { platform, title, category });
    const keywordOrTask = readTask(req.body?.keywordOrTask);
    if (await PlatformTask.exists({ platform, keywordOrTask, isActive: true }).collation(sameText)) {
      throw new InputError(`This task is already on the ${PLATFORM_NAMES[platform]} list.`, 409);
    }
    res.status(201).json(await PlatformTask.create({ platform, title, keywordOrTask, category }));
  } catch (error) {
    answerError(res, error, "Could not add the task");
  }
};

async function addMany(req, res, base) {
  const lines = req.body.tasks.map((value) => (typeof value === "string" ? value.trim() : value)).filter((value) => value !== "");
  if (!lines.length) throw new InputError("Paste at least one task.");
  if (lines.length > MAX_BULK) throw new InputError(`Add at most ${MAX_BULK} tasks at a time.`);
  const tasks = lines.map(readTask);
  const existing = await PlatformTask.find({ platform: base.platform, isActive: true }).select("keywordOrTask").lean();
  const seen = new Set(existing.map((item) => item.keywordOrTask.toLowerCase()));
  const fresh = [];
  for (const keywordOrTask of tasks) {
    if (seen.has(keywordOrTask.toLowerCase())) continue;
    seen.add(keywordOrTask.toLowerCase());
    fresh.push({ ...base, keywordOrTask });
  }
  if (fresh.length) await PlatformTask.insertMany(fresh);
  res.status(201).json({ added: fresh.length, skipped: tasks.length - fresh.length });
}

exports.getAllTasks = async (req, res) => {
  try {
    res.json(await PlatformTask.find({ isActive: true }).sort({ createdAt: -1 }));
  } catch (error) {
    answerError(res, error, "Could not load tasks");
  }
};

exports.deleteTask = async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(404).json({ message: "Task not found" });
    const deleted = await PlatformTask.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: "Task not found" });
    res.json({ message: "Task deleted." });
  } catch (error) {
    answerError(res, error, "Could not delete the task");
  }
};

exports.exportTasks = async (req, res) => {
  try {
    const tasks = await PlatformTask.find({ isActive: true }).sort({ platform: 1, createdAt: 1 }).lean();
    sendCsv(res, "ctr_daily_tasks.csv", [
      ["Task", (t) => t.keywordOrTask], ["Platform", (t) => PLATFORM_NAMES[t.platform] || t.platform], ["Category", (t) => t.category], ["Added on", (t) => dateOnly(t.createdAt)],
    ], tasks);
  } catch (error) {
    answerError(res, error, "Could not export tasks");
  }
};
