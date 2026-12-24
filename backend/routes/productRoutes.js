const express = require("express");
const router = express.Router();

const upload = require("../middleware/upload");

const {
    getProducts,
    getOffers,
    getProductBySlug,
    createProduct,
    updateOfferStatus
} = require("../controllers/productController");

// GET ALL ACTIVE PRODUCTS
router.get("/", getProducts);

// GET ONLY ACTIVE OFFERS
router.get("/offers", getOffers);

// ACTIVATE / DEACTIVATE OFFER
router.patch("/offers/:id/status", updateOfferStatus);

// GET SINGLE PRODUCT
router.get("/:slug", getProductBySlug);

// CREATE PRODUCT OR OFFER
router.post("/", upload.array("images", 10), createProduct);

module.exports = router;