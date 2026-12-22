const { validateServiceAccess } = require("../utils/validateServiceAccess");
const User = require("../models/User");
const Order = require("../models/Order");
const bcrypt = require("bcryptjs");
const { effectiveModules, validateModuleAssignments } = require("../utils/moduleAccess");
const { canManageAdmins } = require("../utils/ownerRules");
const { logActivity } = require("../utils/activity");
const { createInvite, inviteLink, unusablePassword, MIN_PASSWORD_LENGTH } = require("../utils/invites");

// Same rule as invite links. bcrypt reads only the first 72 bytes, so longer
// passwords are refused rather than silently cut.
const PASSWORD_RULE = `Password must be ${MIN_PASSWORD_LENGTH} to 72 characters.`;
const isAcceptablePassword = (password) => typeof password === "string" &&
  password.length >= MIN_PASSWORD_LENGTH && Buffer.byteLength(password) <= 72;

// Adds the modules each person can actually open (owners and admins get some
// implicitly), so the screens show the same access the server enforces.
const withAccess = (user) => {
  const plain = typeof user?.toObject === "function" ? user.toObject() : { ...user };
  delete plain.password;
  delete plain.inviteTokenHash;
  return { ...plain, access: effectiveModules(plain) };
};

const forbidden = (res, message) => res.status(403).json({ success: false, message });

// GET /api/users/admin
const getAdminUsers = async (req, res) => {
  try {
    const users = await User.find({})
      .select("-password")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      users: users.map(withAccess),
    });
  } catch (error) {
    console.error("Get admin users error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch users.",
    });
  }
};

// GET /api/users/admin/:id
const getAdminUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .select("-password +inviteExpiresAt");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      user: withAccess(user),
    });
  } catch (error) {
    console.error("Get admin user error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch user.",
    });
  }
};

// PATCH /api/users/admin/:id/status
const updateUserStatus = async (req, res) => {
  try {
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isActive must be a boolean.",
      });
    }

    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    // Only owners change admin accounts, and never their own or the last owner's.
    if (user.role === "admin") {
      if (!(await canManageAdmins(req.user))) {
        return forbidden(res, "Only an owner can activate or deactivate admins.");
      }
      if (String(user._id) === String(req.user?._id)) {
        return res.status(400).json({ success: false, message: "You cannot deactivate your own account." });
      }
      if (!isActive && user.isOwner === true &&
          (await User.countDocuments({ role: "admin", isOwner: true, isActive: true })) < 2) {
        return res.status(400).json({ success: false, message: "Keep at least one active owner." });
      }
    }

    await User.updateOne({ _id: user._id }, {
      $set: { isActive },
      ...(!isActive ? { $inc: { tokenVersion: 1 } } : {}),
    });
    user.isActive = isActive;
    await logActivity(req, { action: isActive ? "user.activated" : "user.deactivated", target: user });

    return res.status(200).json({
      success: true,
      message: isActive
        ? "User activated successfully."
        : "User deactivated successfully.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        username: user.username,
        role: user.role,
        isActive: user.isActive,
        allowMonthEndPayment: user.allowMonthEndPayment === true,
      },
    });
  } catch (error) {
    console.error("Update user status error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update user status.",
    });
  }
};

// DELETE /api/users/admin/:id
const deleteAdminUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (String(user._id) === String(req.user?._id)) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete your own account.",
      });
    }

    if (user.role === "admin") {
      return res.status(400).json({
        success: false,
        message: "Admin accounts cannot be deleted here.",
      });
    }

    await user.deleteOne();
    await logActivity(req, { action: "user.deleted", target: user, details: { role: user.role } });

    return res.status(200).json({
      success: true,
      message: "User deleted successfully.",
      userId: String(user._id),
    });
  } catch (error) {
    console.error("Delete admin user error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete user.",
    });
  }
};

// PATCH /api/users/admin/:id/password
const resetAdminUserPassword = async (req, res) => {
  try {
    const password =
      typeof req.body?.password === "string" ? req.body.password : "";

    if (!isAcceptablePassword(password)) {
      return res.status(400).json({
        success: false,
        message: PASSWORD_RULE,
      });
    }

    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    if (user.role === "admin" && String(user._id) !== String(req.user?._id) &&
        !(await canManageAdmins(req.user))) {
      return forbidden(res, "Only an owner can reset an admin's password.");
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await User.updateOne({ _id: user._id }, {
      $set: { password: passwordHash },
      $unset: { inviteTokenHash: "", inviteExpiresAt: "" },
      $inc: { tokenVersion: 1 },
    });
    await logActivity(req, { action: "user.password_reset", target: user });

    return res.status(200).json({
      success: true,
      message: "User password reset successfully.",
    });
  } catch (error) {
    console.error("Reset admin user password error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to reset user password.",
    });
  }
};

// GET /api/users/admin/:id/orders
const getAdminUserOrders = async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .select("_id name email username role isActive");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const orders = await Order.find({
      client: user._id,
    })
      .select("-codPin")
      .populate("service", "name category")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      orders,
    });
  } catch (error) {
    console.error("Get admin user orders error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch user orders.",
    });
  }
};

// POST /api/users
const createAdminUser = async (req, res) => {
  try {
    const {
      name,
      email,
      username,
      password,
      role = "client",
      allowMonthEndPayment = false,
      invite = false,
    } = req.body;

    if (typeof allowMonthEndPayment !== "boolean" ||
        (allowMonthEndPayment && role !== "client")) {
      return res.status(400).json({ success: false,
        message: "Pay on Month-End must be a boolean and can only be enabled for clients." });
    }

    if (typeof invite !== "boolean") {
      return res.status(400).json({ success: false, message: "invite must be a boolean." });
    }

    // Validate required fields. With an invite, the person sets their own password.
    if (!name || !email || !username || (!invite && !password)) {
      return res.status(400).json({
        success: false,
        message: invite
          ? "Name, email and username are required."
          : "Name, email, username and password are required.",
      });
    }

    // Validate role
    if (!["client", "employee", "admin"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user role.",
      });
    }

    if (role === "admin" && !(await canManageAdmins(req.user))) {
      return forbidden(res, "Only an owner can create admins.");
    }

    const modules = validateModuleAssignments(req.body.modules === undefined ? [] : req.body.modules, role);

    // Validate password length
    if (!invite && !isAcceptablePassword(password)) {
      return res.status(400).json({
        success: false,
        message: PASSWORD_RULE,
      });
    }

    // Normalize values
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = username.trim().toLowerCase();

    // Check duplicate email
    const existingEmail = await User.findOne({
      email: normalizedEmail,
    });

    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered.",
      });
    }

    // Check duplicate username
    const existingUsername = await User.findOne({
      username: normalizedUsername,
    });

    if (existingUsername) {
      return res.status(409).json({
        success: false,
        message: "Username is already taken.",
      });
    }

    if (req.body.serviceAccess !== undefined && role !== "client") {
      return res.status(400).json({ success: false, message: "Service access applies only to clients." });
    }
    const serviceAccess = role === "client" ? await validateServiceAccess(req.body.serviceAccess === undefined ? { mode: "groups", groups: ["content"], serviceIds: [] } : req.body.serviceAccess) : undefined;

    // Hash password. An invited person gets one nobody knows until they set theirs.
    const hashedPassword = await bcrypt.hash(invite ? unusablePassword() : password, 10);
    const pendingInvite = invite ? createInvite() : null;

    // Create user
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      username: normalizedUsername,
      password: hashedPassword,
      role,
      allowMonthEndPayment,
      ...(serviceAccess ? { serviceAccess } : {}),
      ...(role !== "client" ? { modules } : {}),
      ...(pendingInvite ? { inviteTokenHash: pendingInvite.hash, inviteExpiresAt: pendingInvite.expiresAt } : {}),
      isActive: true,
    });

    await logActivity(req, {
      action: "user.created", target: user,
      details: { role, modules: role !== "client" ? modules : undefined, invite },
    });

    return res.status(201).json({
      success: true,
      message: "User created successfully.",
      ...(pendingInvite ? { inviteLink: inviteLink(pendingInvite.token), inviteExpiresAt: pendingInvite.expiresAt } : {}),
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        username: user.username,
        role: user.role,
        isActive: user.isActive,
        allowMonthEndPayment: user.allowMonthEndPayment === true,
        ...(user.role === "client" ? { serviceAccess: user.serviceAccess } : { modules: user.modules }),
        access: effectiveModules(user),
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    console.error("Create admin user error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create user.",
    });
  }
};

const updateMonthEndPermission = async (req, res) => {
  try {
    if (req.user?.role !== "admin") {
      return res.status(403).json({ success: false, message: "Admin access required." });
    }
    const { allowMonthEndPayment } = req.body || {};
    if (typeof allowMonthEndPayment !== "boolean") {
      return res.status(400).json({ success: false, message: "allowMonthEndPayment must be a boolean." });
    }
    const user = await User.findOneAndUpdate(
      { _id: req.params.id, role: "client" },
      { $set: { allowMonthEndPayment } },
      { returnDocument: "after", runValidators: true },
    ).select("-password");
    if (!user) {
      return res.status(404).json({ success: false, message: "Client not found." });
    }
    await logActivity(req, { action: "user.month_end_changed", module: "content", target: user, details: { allowMonthEndPayment } });
    return res.json({ success: true, message: "Payment permission updated.", user });
  } catch (error) {
    console.error("Update month-end permission error:", error);
    return res.status(500).json({ success: false, message: "Unable to update payment permission." });
  }
};

const updateServiceAccess = async (req, res) => {
  try {
    if (req.user?.role !== "admin") return res.status(403).json({ success: false, message: "Admin access required." });
    const serviceAccess = await validateServiceAccess(req.body?.serviceAccess);
    const user = await User.findOneAndUpdate(
      { _id: req.params.id, role: "client" },
      { $set: { serviceAccess } },
      { returnDocument: "after", runValidators: true },
    ).select("-password");
    if (!user) return res.status(404).json({ success: false, message: "Client not found." });
    await logActivity(req, { action: "user.service_access_changed", module: "content", target: user, details: { serviceAccess } });
    return res.json({ success: true, message: "Service access updated.", user });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false,
      message: error.statusCode ? error.message : "Unable to update service access." });
  }
};

// PATCH /api/users/:id/modules  { modules: [{ key, level }] }
const updateUserModules = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select("-password");
    if (!user) return res.status(404).json({ success: false, message: "User not found." });
    if (user.role === "client") {
      return res.status(400).json({ success: false, message: "Clients use service access, not modules." });
    }
    if (user.role === "admin" && !(await canManageAdmins(req.user))) {
      return forbidden(res, "Only an owner can change an admin's modules.");
    }
    const modules = validateModuleAssignments(req.body?.modules, user.role);
    const before = effectiveModules(user);
    user.modules = modules;
    await user.save();
    await logActivity(req, { action: "user.modules_changed", target: user, details: { before, after: modules } });
    return res.json({ success: true, message: "Module access updated.", user: withAccess(user) });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    console.error("Update user modules error:", error);
    return res.status(500).json({ success: false, message: "Unable to update module access." });
  }
};

// PATCH /api/users/:id/owner  { isOwner: boolean }
const updateOwnerStatus = async (req, res) => {
  try {
    const { isOwner } = req.body || {};
    if (typeof isOwner !== "boolean") return res.status(400).json({ success: false, message: "isOwner must be a boolean." });
    if (!(await canManageAdmins(req.user))) return forbidden(res, "Only an owner can change owner status.");
    const user = await User.findById(req.params.id).select("-password");
    if (!user) return res.status(404).json({ success: false, message: "User not found." });
    if (user.role !== "admin") return res.status(400).json({ success: false, message: "Only admins can be owners." });
    if (!isOwner && user.isOwner === true &&
        (await User.countDocuments({ role: "admin", isOwner: true, isActive: true })) < 2) {
      return res.status(400).json({ success: false, message: "Keep at least one active owner." });
    }
    user.isOwner = isOwner;
    await user.save();
    await logActivity(req, { action: "user.owner_changed", target: user, details: { isOwner } });
    return res.json({ success: true, message: isOwner ? "Owner added." : "Owner removed.", user: withAccess(user) });
  } catch (error) {
    console.error("Update owner status error:", error);
    return res.status(500).json({ success: false, message: "Unable to update owner status." });
  }
};

// POST /api/users/:id/invite  -> { inviteLink, inviteExpiresAt }
// A new link replaces any earlier one. The person's current password keeps
// working until they use the link.
const createUserInvite = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select("_id name role isActive");
    if (!user) return res.status(404).json({ success: false, message: "User not found." });
    if (!user.isActive) return res.status(400).json({ success: false, message: "Activate this person before sending an invite." });
    if (user.role === "admin" && String(user._id) !== String(req.user?._id) && !(await canManageAdmins(req.user))) {
      return forbidden(res, "Only an owner can create an invite for an admin.");
    }
    const invite = createInvite();
    await User.updateOne({ _id: user._id }, { $set: { inviteTokenHash: invite.hash, inviteExpiresAt: invite.expiresAt } });
    await logActivity(req, { action: "user.invite_created", target: user });
    return res.status(201).json({ success: true, inviteLink: inviteLink(invite.token), inviteExpiresAt: invite.expiresAt });
  } catch (error) {
    console.error("Create invite error:", error);
    return res.status(500).json({ success: false, message: "Unable to create an invite link." });
  }
};

module.exports = {
  updateUserModules,
  updateOwnerStatus,
  createUserInvite,
  updateServiceAccess,
  updateMonthEndPermission,
  getAdminUsers,
  getAdminUserById,
  updateUserStatus,
  deleteAdminUser,
  resetAdminUserPassword,
  getAdminUserOrders,
  createAdminUser,
};
