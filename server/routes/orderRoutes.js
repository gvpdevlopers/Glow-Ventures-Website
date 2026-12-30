const express = require("express");
const objectIdParam = require("../middleware/objectIdParam");
const orderForClient = require("../middleware/orderForClient");

const {
  getPaymentPricing,
  getCouponQuote,
  getOrderQuote,
  createOrder,
  getMyOrders,
  getLatestMyOrder,
  getOrderById,
  getAdminOrders,
  getAdminOrderById,
  getStaffOrders,
  getStaffOrderById,
  updateServiceProgress,
  updateServiceDelivery,
  updateDeliverable,
  reviewDeliverable,
  updateOrderStatus,
  updatePaymentStatus,
  updateDeliveryLink,
  updateInvoice,
  updateAdminNotes,
  getAdminCodOrders,
} = require("../controllers/orderController");

const { getMyOrderNotifications } = require("../controllers/clientNotificationsController");
const messages = require("../controllers/orderMessagesController");
const protect = require("../middleware/auth");
const adminOnly = require("../middleware/admin");
const orderStaff = require("../middleware/orderStaff");

const router = express.Router();
router.param("id", objectIdParam("order"));
const { archiveOrder, restoreOrder } = require("../controllers/orderArchiveController");
const workspace = require("../controllers/orderWorkspaceController");
// Team workspace: activity list for admins and staff; assignment for admins. Before /admin/:id.
router.get("/admin/assignable-staff", protect, adminOnly, workspace.getAssignableStaff);
router.get("/admin/:id/activity", protect, adminOnly, workspace.getOrderActivity);
router.get("/staff/:id/activity", protect, orderStaff, workspace.getOrderActivity);
router.patch("/admin/:id/assignment", protect, adminOnly, workspace.updateOrderAssignment);
router.delete("/admin/:id", protect, adminOnly, archiveOrder);
router.post("/admin/:id/restore", protect, adminOnly, restoreOrder);
const adCredit = require("../controllers/adCreditController");
router.get("/ad-credit", protect, orderForClient, adCredit.getMyAdCredit);
router.get("/admin/:id/ad-credit", protect, adminOnly, adCredit.getOrderAdCredit);
router.post("/admin/:id/ad-credit", protect, adminOnly, adCredit.issueAdCredit);
router.get("/staff/:id/ad-credit", protect, orderStaff, adCredit.getOrderAdCredit);
router.post("/staff/:id/ad-credit", protect, orderStaff, adCredit.issueAdCredit);
router.post("/admin/:id/ad-credit/apply", protect, adminOnly, adCredit.applyOrderCredit);
router.post("/staff/:id/ad-credit/apply", protect, orderStaff, adCredit.applyOrderCredit);

router.get(
  "/payment-pricing",
  protect,
  orderForClient,
  getPaymentPricing
);

router.post(
  "/coupon-quote",
  protect,
  orderForClient,
  getCouponQuote,
);

router.post(
  "/quote",
  protect,
  orderForClient,
  getOrderQuote,
);

/*
|--------------------------------------------------------------------------
| Admin Routes
|--------------------------------------------------------------------------
| Keep these BEFORE /:id
|--------------------------------------------------------------------------
*/

router.get(
  "/admin",
  protect,
  adminOnly,
  getAdminOrders
);

router.get(
  "/admin/cod",
  protect,
  adminOnly,
  getAdminCodOrders
);

router.get(
  "/admin/:id",
  protect,
  adminOnly,
  getAdminOrderById
);

router.patch(
  "/admin/:id/items/:itemId/service-progress",
  protect,
  adminOnly,
  updateServiceProgress
);

router.patch(
  "/admin/:id/status",
  protect,
  adminOnly,
  updateOrderStatus
);

router.patch(
  "/admin/:id/payment-status",
  protect,
  adminOnly,
  updatePaymentStatus
);

router.patch(
  "/admin/:id/delivery",
  protect,
  adminOnly,
  updateDeliveryLink
);

router.patch(
  "/admin/:id/invoice",
  protect,
  adminOnly,
  updateInvoice
);

router.patch(
  "/admin/:id/notes",
  protect,
  adminOnly,
  updateAdminNotes
);

/*
|--------------------------------------------------------------------------
| Employee order operations
|--------------------------------------------------------------------------
| Employees can process orders, but cannot access admin notes or COD tools.
|--------------------------------------------------------------------------
*/

router.get(
  "/staff",
  protect,
  orderStaff,
  getStaffOrders
);

router.get(
  "/staff/:id",
  protect,
  orderStaff,
  getStaffOrderById
);

router.patch(
  "/staff/:id/items/:itemId/service-progress",
  protect,
  orderStaff,
  updateServiceProgress
);

router.patch(
  "/staff/:id/status",
  protect,
  orderStaff,
  updateOrderStatus
);

router.patch(
  "/staff/:id/payment-status",
  protect,
  orderStaff,
  updatePaymentStatus
);

router.patch(
  "/staff/:id/delivery",
  protect,
  orderStaff,
  updateDeliveryLink
);

router.patch(
  "/staff/:id/invoice",
  protect,
  orderStaff,
  updateInvoice
);

router.patch("/admin/:id/items/:itemId/deliverables/:deliverableKey", protect, adminOnly, updateDeliverable);
router.patch("/staff/:id/items/:itemId/deliverables/:deliverableKey", protect, orderStaff, updateDeliverable);
// Messages with the client: the same thread for admins and staff.
router.get("/admin/:id/messages", protect, adminOnly, messages.listTeamOrderMessages);
router.post("/admin/:id/messages", protect, adminOnly, messages.postTeamOrderMessage);
router.get("/staff/:id/messages", protect, orderStaff, messages.listTeamOrderMessages);
router.post("/staff/:id/messages", protect, orderStaff, messages.postTeamOrderMessage);
router.patch("/admin/:id/items/:itemId/delivery", protect, adminOnly, updateServiceDelivery);
router.patch("/staff/:id/items/:itemId/delivery", protect, orderStaff, updateServiceDelivery);

/*
|--------------------------------------------------------------------------
| Client Routes
|--------------------------------------------------------------------------
*/

router.get(
  "/",
  protect,
  getMyOrders
);

router.get(
  "/latest",
  protect,
  orderForClient,
  getLatestMyOrder
);

// The client's bell: recent changes the team made to their orders.
router.get("/notifications", protect, getMyOrderNotifications);

router.get(
  "/:id",
  protect,
  getOrderById
);

// The client's side of the order: messages with the team, and approving deliverables.
router.get("/:id/messages", protect, messages.listMyOrderMessages);
router.post("/:id/messages", protect, messages.postMyOrderMessage);
router.post("/:id/items/:itemId/deliverables/:deliverableKey/review", protect, reviewDeliverable);

router.post(
  "/",
  protect,
  orderForClient,
  createOrder
);

module.exports = router;
