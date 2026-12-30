const express = require("express");
const objectIdParam = require("../middleware/objectIdParam");
const orderForClient = require("../middleware/orderForClient");

const {
  getPublicServices,
  getServiceTemplates,
  getActiveServices,
  getServiceById,
  getAdminServices,
  getAdminServiceById,
  createService,
  updateService,
  toggleServiceStatus,
} = require("../controllers/serviceController");

const protect = require("../middleware/auth");
const adminOnly = require("../middleware/admin");

const router = express.Router();
router.param("id", objectIdParam("service"));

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
  getAdminServices
);

/*
|--------------------------------------------------------------------------
| Public Routes
|--------------------------------------------------------------------------
*/

router.get(
  "/public",
  getPublicServices
);

router.get("/admin/templates", protect, adminOnly, getServiceTemplates);

router.get(
  "/admin/:id",
  protect,
  adminOnly,
  getAdminServiceById
);

router.post(
  "/admin",
  protect,
  adminOnly,
  createService
);

router.patch(
  "/admin/:id",
  protect,
  adminOnly,
  updateService
);

router.patch(
  "/admin/:id/toggle",
  protect,
  adminOnly,
  toggleServiceStatus
);

/*
|--------------------------------------------------------------------------
| Client Routes
|--------------------------------------------------------------------------
*/

router.get(
  "/",
  protect,
  orderForClient,
  getActiveServices
);

router.get(
  "/:id",
  protect,
  orderForClient,
  getServiceById
);

module.exports = router;