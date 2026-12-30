const express = require("express");
const router = express.Router();

const customerAuth = require("../middleware/customerAuth");

const {
  getCart,
  updateCart
} = require("../controllers/cartController");

router.get("/", customerAuth, getCart);
router.put("/", customerAuth, updateCart);

module.exports = router;