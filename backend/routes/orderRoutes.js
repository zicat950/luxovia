const express = require("express");
const router = express.Router();

const {
    getOrder,
<<<<<<< Updated upstream
=======
    trackOrder,
>>>>>>> Stashed changes
    getAllOrders,
    getPendingBankTransfers,
    verifyBankTransfer,
    getDashboardStats,
    updateOrderStatus
} = require("../controllers/orderController");

const adminAuth = require("../middleware/adminAuth");

<<<<<<< Updated upstream
// Verified orders
router.get("/admin/all", adminAuth, getAllOrders);

// Dashboard
router.get("/admin/dashboard", adminAuth, getDashboardStats);

// Pending bank transfers
=======
// Customer: securely track an order using order number + email.
// Keep this route before /:id so "track" is not treated as an order ID.
router.post("/track", trackOrder);

// Admin: verified and paid orders only
router.get("/admin/all", adminAuth, getAllOrders);

// Admin dashboard statistics
router.get("/admin/dashboard", adminAuth, getDashboardStats);

// Admin: pending bank transfers
>>>>>>> Stashed changes
router.get(
    "/admin/bank-transfers/pending",
    adminAuth,
    getPendingBankTransfers
);

<<<<<<< Updated upstream
// Verify bank transfer
=======
// Admin: verify bank transfer
>>>>>>> Stashed changes
router.put(
    "/admin/bank-transfers/:id/verify",
    adminAuth,
    verifyBankTransfer
);

<<<<<<< Updated upstream
// Update delivery status
=======
// Admin: update delivery status
>>>>>>> Stashed changes
router.put(
    "/admin/status/:id",
    adminAuth,
    updateOrderStatus
);

<<<<<<< Updated upstream
// Customer order details
router.get("/:id", getOrder);

module.exports = router;
=======
// Existing customer order confirmation/details route
router.get("/:id", getOrder);

module.exports = router;
>>>>>>> Stashed changes
