const express = require("express");
const router = express.Router();

const customerAuth = require("../middleware/customerAuth");

const {
  getWishlist,
  updateWishlist
} = require("../controllers/wishlistController");

router.get("/", customerAuth, getWishlist);
router.put("/", customerAuth, updateWishlist);

module.exports = router;