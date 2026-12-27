const express = require("express");
const router = express.Router();

// MIDDLEWARE
const upload = require("../middleware/upload");
const adminAuth = require("../middleware/adminAuth");

// CONTROLLERS
const {
    getProducts,
    getOffers,
    getProductBySlug,
    createProduct,
    updateProduct,
    updateOfferStatus
} = require("../controllers/productController");


// ==========================================
// PUBLIC ROUTES
// ==========================================

// GET ALL ACTIVE PRODUCTS
router.get("/", getProducts);

// GET ONLY ACTIVE OFFERS
router.get("/offers", getOffers);

// GET SINGLE PRODUCT BY SLUG
router.get("/:slug", getProductBySlug);


// ==========================================
// ADMIN PROTECTED ROUTES
// ==========================================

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

// EDIT / UPDATE PRODUCT
router.put(
    "/:id",
    adminAuth,
    upload.array("images", 10),
    updateProduct
);


module.exports = router;