const express = require("express");
const objectIdParam = require("../middleware/objectIdParam");

const {
  createAdminUser,
  updateServiceAccess,
  updateMonthEndPermission,
  getAdminUsers,
  getAdminUserById,
  updateUserStatus,
  deleteAdminUser,
  resetAdminUserPassword,
  getAdminUserOrders,
  updateUserModules,
  updateOwnerStatus,
  createUserInvite,
} = require("../controllers/adminUserController");

const protect = require("../middleware/auth");
const adminOnly = require("../middleware/admin");

const router = express.Router();
router.param("id", objectIdParam("user"));

router.use(protect, adminOnly);


// Create user
router.post("/", createAdminUser);

// Get all users
router.get("/", getAdminUsers);

// Get single user
router.get("/:id", getAdminUserById);

router.patch("/:id/service-access", updateServiceAccess);

router.patch("/:id/payment-permissions", updateMonthEndPermission);

// Glow Hub: module access, owner status and invite links
router.patch("/:id/modules", updateUserModules);
router.patch("/:id/owner", updateOwnerStatus);
router.post("/:id/invite", createUserInvite);

// Update user status
router.patch("/:id/status", updateUserStatus);

// Reset password and delete account
router.patch("/:id/password", resetAdminUserPassword);
router.delete("/:id", deleteAdminUser);

// Get user's orders
router.get("/:id/orders", getAdminUserOrders);

module.exports = router;