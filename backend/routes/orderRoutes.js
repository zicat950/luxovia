const express = require("express");
const router = express.Router();

const {
    getOrder,
    trackOrder,
    getAllOrders,
    getPendingBankTransfers,
    verifyBankTransfer,
    getDashboardStats,
    updateOrderStatus
} = require("../controllers/orderController");

const adminAuth = require("../middleware/adminAuth");

// ========================================
// CUSTOMER ORDER TRACKING
// ========================================

router.post("/track", trackOrder);


// ========================================
// ADMIN ORDER MANAGEMENT
// ========================================

// Verified and paid orders
router.get("/admin/all", adminAuth, getAllOrders);

// Dashboard statistics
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


// ========================================
// CUSTOMER ORDER DETAILS
// ========================================

router.get("/:id", getOrder);


module.exports = router;