const express = require("express");
const router = express.Router();

const {
    createCheckoutSession,
    capturePayPalOrder
} = require("../controllers/orderController");

const optionalCustomerAuth = require("../middleware/optionalCustomerAuth");

// Create checkout session
// Allows both logged-in customers and guest checkout
router.post(
    "/session",
    optionalCustomerAuth,
    createCheckoutSession
);

// PayPal payment capture
router.get(
    "/capture",
    capturePayPalOrder
);

module.exports = router;
