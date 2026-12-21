const express = require("express");
const router = express.Router();

const {
    getOrder
} = require("../controllers/orderController");

// Get order details
router.get("/:id", getOrder);

module.exports = router;