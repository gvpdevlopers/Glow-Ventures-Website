const fs = require("fs/promises");
const mongoose = require("mongoose");
const User = require("../models/User");
const ActivityLog = require("../models/ActivityLog");
const { MODULES } = require("../modules/registry");
const { describeModules, effectiveModules } = require("../utils/moduleAccess");
const { canManageAdmins } = require("../utils/ownerRules");
const { ACTIONS } = require("../utils/activity");
const { ownsDatabase, getDatabaseUsage } = require("../db/connections");

// GET /api/hub/modules — the modules the signed-in person can open.
const getMyModules = (req, res) => res.json({
  success: true,
  isOwner: req.user.isOwner === true,
  modules: describeModules(req.user),
});

// The nightly backup script (deploy/hub/backup-databases.sh) writes this file.
const readBackupStatus = async () => {
  const file = process.env.BACKUP_STATUS_FILE || "/var/lib/glow-hub/backup-status.json";
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch {
    return null;
  }
};

// GET /api/hub/admin/modules — every module with its people, storage and last backup.
const getModuleOverview = async (req, res) => {
  try {
    const staff = await User.find({ role: { $in: ["admin", "employee"] }, isActive: true })
      .select("role isOwner modules").lean();
    const backup = await readBackupStatus();

    const modules = await Promise.all(MODULES.map(async (module) => {
      const people = staff.filter((user) => effectiveModules(user).some((entry) => entry.key === module.key)).length;
      // Planned modules have no database until their setting exists.
      let storage = null;
      let storageError = null;
      if (module.status === "active" || ownsDatabase(module.key)) {
        try {
          storage = await getDatabaseUsage(module.key);
        } catch (error) {
          storageError = "Database unavailable";
          console.error(`Storage check failed for ${module.key}:`, error.message);
        }
      }
      const backupEntry = backup?.databases?.find((entry) => entry.key === module.key) ||
        (!ownsDatabase(module.key) ? backup?.databases?.find((entry) => entry.key === "core") : null);
      return {
        key: module.key,
        name: module.name,
        description: module.description,
        status: module.status,
        phase: module.phase,
        people,
        storage,
        storageError,
        lastBackup: backupEntry ? { ok: backupEntry.ok === true, at: backup.finishedAt, bytes: backupEntry.bytes ?? null } : null,
      };
    }));

    return res.json({ success: true, modules, backupFinishedAt: backup?.finishedAt || null });
  } catch (error) {
    console.error("Module overview error:", error);
    return res.status(500).json({ success: false, message: "Unable to load modules." });
  }
};

const PAGE_SIZE = 50;
const isDay = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);

// GET /api/hub/admin/activity?module=&actor=&from=YYYY-MM-DD&to=YYYY-MM-DD&page=1 — owners only.
const getActivity = async (req, res) => {
  try {
    if (!(await canManageAdmins(req.user))) {
      return res.status(403).json({ success: false, message: "Only an owner can read the activity log." });
    }
    const { module, actor, from, to } = req.query;
    const page = Math.max(1, Math.min(1000, Number.parseInt(req.query.page, 10) || 1));
    const filter = {};
    if (typeof module === "string" && module) filter.module = module;
    if (typeof actor === "string" && actor) {
      if (!mongoose.isValidObjectId(actor)) return res.status(400).json({ success: false, message: "Invalid person." });
      filter.actor = actor;
    }
    if (isDay(from) || isDay(to)) {
      filter.createdAt = {};
      if (isDay(from)) filter.createdAt.$gte = new Date(`${from}T00:00:00.000+05:30`);
      if (isDay(to)) filter.createdAt.$lte = new Date(`${to}T23:59:59.999+05:30`);
    }

    const [entries, total] = await Promise.all([
      ActivityLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).lean(),
      ActivityLog.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      page,
      pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
      total,
      entries: entries.map((entry) => ({ ...entry, label: ACTIONS[entry.action] || entry.action })),
    });
  } catch (error) {
    console.error("Activity log error:", error);
    return res.status(500).json({ success: false, message: "Unable to load the activity log." });
  }
};

module.exports = { getMyModules, getModuleOverview, getActivity };
