const express = require("express");
const objectIdParam = require("../middleware/objectIdParam");
const protect = require("../middleware/auth");
const adminOnly = require("../middleware/admin");
const {
  listCoupons,
  listCouponTargets,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  getCouponUsages,
  validateCheckoutCoupon,
} = require("../controllers/couponController");

const router = express.Router();
router.param("id", objectIdParam("coupon"));

router.post("/validate", protect, validateCheckoutCoupon);

router.use("/admin", protect, adminOnly);
router.get("/admin", listCoupons);
router.get("/admin/targets", listCouponTargets);
router.post("/admin", createCoupon);
router.patch("/admin/:id", updateCoupon);
router.delete("/admin/:id", deleteCoupon);
router.get("/admin/:id/usages", getCouponUsages);

module.exports = router;
