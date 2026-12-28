const express = require("express");
const router = express.Router();

const {
    createAdmin,
    loginAdmin,
    resetAdminPassword,
    getAllCustomers
} = require("../controllers/adminController");

const adminAuth = require("../middleware/adminAuth");

// =====================================
// ADMIN AUTHENTICATION
// =====================================

router.post("/setup", createAdmin);

router.post("/login", loginAdmin);

router.post("/reset-password", resetAdminPassword);


// =====================================
// CUSTOMER MANAGEMENT
// =====================================

router.get(
    "/customers",
    adminAuth,
    getAllCustomers
);

module.exports = router;