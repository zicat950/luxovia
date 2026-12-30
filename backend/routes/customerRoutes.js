const express = require("express");
const router = express.Router();

const {
  registerCustomer,
  verifyRegistrationOtp,
  resendRegistrationOtp,
  loginCustomer,
  forgotPassword,
  verifyPasswordOtp,
  resetPassword,
  getCustomerProfile,
  updateCustomerProfile,
  changeCustomerPassword,
  getMyOrders,
  getMyOrderDetails
} = require("../controllers/customerController");

const customerAuth = require("../middleware/customerAuth");

// Registration and login
router.post("/register", registerCustomer);
router.post("/verify-registration-otp", verifyRegistrationOtp);
router.post("/resend-registration-otp", resendRegistrationOtp);
router.post("/login", loginCustomer);

// Forgot password
router.post("/forgot-password", forgotPassword);
router.post("/verify-password-otp", verifyPasswordOtp);
router.post("/reset-password", resetPassword);

// Customer profile
router.get("/profile", customerAuth, getCustomerProfile);
router.patch("/profile", customerAuth, updateCustomerProfile);
router.patch("/change-password", customerAuth, changeCustomerPassword);

// Customer orders
router.get("/my-orders", customerAuth, getMyOrders);
router.get("/my-orders/:id", customerAuth, getMyOrderDetails);

module.exports = router;