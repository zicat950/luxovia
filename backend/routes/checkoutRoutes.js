const express = require("express");
const router = express.Router();

const {
    createCheckoutSession,
    capturePayPalOrder
} = require("../controllers/orderController");

// Create checkout session
router.post("/session", createCheckoutSession);

// Capture PayPal payment
router.get("/capture", capturePayPalOrder);

module.exports = router;