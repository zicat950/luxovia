const express = require("express");
const router = express.Router();

const {
  registerCustomer,
  loginCustomer,
  getCustomerProfile,
  getMyOrders,
  getMyOrderDetails
} = require("../controllers/customerController");

const customerAuth = require("../middleware/customerAuth");

router.post("/register", registerCustomer);
router.post("/login", loginCustomer);

router.get("/profile", customerAuth, getCustomerProfile);
router.get("/my-orders", customerAuth, getMyOrders);
router.get("/my-orders/:id", customerAuth, getMyOrderDetails);

module.exports = router;