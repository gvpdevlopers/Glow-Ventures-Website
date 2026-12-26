const { hasModuleAccess } = require("../utils/moduleAccess");

// Company-wide order money (order value, collected, top clients and services) is for
// owners and managers: admins, and staff with Content at "manage". Use after orderStaff.
const contentManager = (req, res, next) => {
  if (hasModuleAccess(req.user, "content", "manage")) return next();
  return res.status(403).json({ success: false, message: "Order figures are for managers. Ask an admin for Manage access to Content." });
};

module.exports = contentManager;
