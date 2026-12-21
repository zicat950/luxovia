const express = require("express");
const router = express.Router();

const {
    getPaymentConfig
} = require("../controllers/paymentController");

// Get available payment methods
router.get("/config", getPaymentConfig);

module.exports = router;