const express = require("express");
const objectIdParam = require("../middleware/objectIdParam");
const protect = require("../middleware/auth");
const adminOnly = require("../middleware/admin");
const orderForClient = require("../middleware/orderForClient");
const { listAdminPackages, createPackage, updatePackage, deletePackage, listClientPackages, getClientPackage, eligibleClients, previewPackage } = require("../controllers/packageController");

const router = express.Router();
router.param("id", objectIdParam("package"));
router.get("/", protect, orderForClient, (req, res, next) => req.user?.role === "client" ? listClientPackages(req, res, next) : res.status(403).json({ success: false, message: "Only clients can browse packages." }));
router.get("/admin", protect, adminOnly, listAdminPackages);
router.post("/admin/eligible-clients", protect, adminOnly, eligibleClients);
router.post("/admin/preview", protect, adminOnly, previewPackage);
router.post("/admin", protect, adminOnly, createPackage);
router.patch("/admin/:id", protect, adminOnly, updatePackage);
router.delete("/admin/:id", protect, adminOnly, deletePackage);
router.get("/:id", protect, orderForClient, (req, res, next) => req.user?.role === "client" ? getClientPackage(req, res, next) : res.status(403).json({ success: false, message: "Only clients can view packages." }));
module.exports = router;
