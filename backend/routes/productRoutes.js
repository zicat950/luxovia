const express = require("express");
const router = express.Router();

const upload = require("../middleware/upload");
const adminAuth = require("../middleware/adminAuth");

const {
    getProducts,
    getOffers,
    getProductBySlug,
    createProduct,
    updateOfferStatus
} = require("../controllers/productController");

// ==================================
// PUBLIC ROUTES
// ==================================

// GET ALL ACTIVE PRODUCTS
router.get("/", getProducts);

// GET ONLY ACTIVE OFFERS
router.get("/offers", getOffers);

// GET SINGLE PRODUCT
router.get("/:slug", getProductBySlug);


// ==================================
// ADMIN PROTECTED ROUTES
// ==================================

// ACTIVATE / DEACTIVATE OFFER
router.patch(
    "/offers/:id/status",
    adminAuth,
    updateOfferStatus
);

// CREATE PRODUCT OR OFFER
router.post(
    "/",
    adminAuth,
    upload.array("images", 10),
    createProduct
);

module.exports = router;