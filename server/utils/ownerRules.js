const User = require("../models/User");

// Owners manage admins and read the activity log. Until the first owner is set
// (scripts/migrateHubAccess.js --owner=<email>), every admin keeps those rights,
// so nobody is locked out during the switch.

const ownerExists = async () => Boolean(await User.exists({ role: "admin", isOwner: true, isActive: true }));

/** True when this signed-in person may manage admin accounts and owner settings. */
const canManageAdmins = async (user) => {
  if (user?.role !== "admin") return false;
  if (user.isOwner === true) return true;
  return !(await ownerExists());
};

module.exports = { ownerExists, canManageAdmins };
