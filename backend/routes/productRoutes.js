const express = require("express");
const router = express.Router();

const upload = require("../middleware/upload");

const {
    getProducts,
    getProductBySlug,
    createProduct
} = require("../controllers/productController");

// GET ALL PRODUCTS
router.get("/", getProducts);

// GET SINGLE PRODUCT
router.get("/:slug", getProductBySlug);

// ADD PRODUCT
router.post("/", upload.array("images", 10), createProduct);

module.exports = router;