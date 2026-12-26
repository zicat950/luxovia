const express = require("express");
const router = express.Router();

const {
  getOrder,
  getAllOrders,
  getDashboardStats,
  updateOrderStatus
} = require("../controllers/orderController");

const adminAuth = require("../middleware/adminAuth");

// Public: Get individual order
router.get("/:id", getOrder);

// Protected: Admin order management
router.get("/admin/all", adminAuth, getAllOrders);
router.get("/admin/dashboard", adminAuth, getDashboardStats);
router.put("/admin/status/:id", adminAuth, updateOrderStatus);

module.exports = router;