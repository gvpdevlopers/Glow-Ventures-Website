const { hasModuleAccess } = require("../utils/moduleAccess");

const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// Order operations for admins and staff. Admins always have Content; staff need
// the Content module ticked: "view" to read orders, "edit" to change them.
const orderStaff = (req, res, next) => {
  if (!req.user || !["admin", "employee"].includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: "Order management access required.",
    });
  }

  const level = READ_METHODS.has(req.method) ? "view" : "edit";
  if (!hasModuleAccess(req.user, "content", level)) {
    return res.status(403).json({
      success: false,
      message: `You don't have ${level} access to Content.`,
    });
  }

  next();
};

module.exports = orderStaff;
