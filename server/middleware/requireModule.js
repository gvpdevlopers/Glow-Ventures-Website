const { hasModuleAccess } = require("../utils/moduleAccess");
const { getModule } = require("../modules/registry");

const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Lets a request through only when the signed-in person has the module at the
 * given level. Use after `protect`.
 *
 *   app.use("/api/m/ranking", protect, requireModule("ranking"), rankingRoutes);
 *
 * With no level, reading needs "view" and any change needs "edit".
 */
const requireModule = (key, level) => {
  if (!getModule(key)) throw new Error(`requireModule: unknown module "${key}"`);
  return (req, res, next) => {
    const needed = level || (READ_METHODS.has(req.method) ? "view" : "edit");
    if (!req.user || !hasModuleAccess(req.user, key, needed)) {
      return res.status(403).json({
        success: false,
        message: `You don't have ${needed} access to ${getModule(key).name}.`,
      });
    }
    return next();
  };
};

module.exports = requireModule;
