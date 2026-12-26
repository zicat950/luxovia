const express = require("express");
const router = express.Router();

const {
    getOrder,
    getAllOrders,
    getPendingBankTransfers,
    verifyBankTransfer,
    getDashboardStats,
    updateOrderStatus
} = require("../controllers/orderController");

const adminAuth = require("../middleware/adminAuth");

// Verified orders
router.get("/admin/all", adminAuth, getAllOrders);

// Dashboard
router.get("/admin/dashboard", adminAuth, getDashboardStats);

// Pending bank transfers
router.get(
    "/admin/bank-transfers/pending",
    adminAuth,
    getPendingBankTransfers
);

// Verify bank transfer
router.put(
    "/admin/bank-transfers/:id/verify",
    adminAuth,
    verifyBankTransfer
);

// Update delivery status
router.put(
    "/admin/status/:id",
    adminAuth,
    updateOrderStatus
);

// Customer order details
router.get("/:id", getOrder);

module.exports = router;
