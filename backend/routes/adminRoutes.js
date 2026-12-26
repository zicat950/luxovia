const express = require("express");
const router = express.Router();

const {
  createAdmin,
  loginAdmin
} = require("../controllers/adminController");

// One-time admin creation
router.post("/setup", createAdmin);

// Admin login
router.post("/login", loginAdmin);

module.exports = router;