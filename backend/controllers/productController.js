const Product = require("../models/product");

// Convert values to Boolean
const toBoolean = (value) => {
    return (
        value === true ||
        value === "true" ||
        value === "1"
    );
};

// Convert form values to arrays
const toArray = (value) => {
    if (!value) return [];

    if (Array.isArray(value)) return value;

    try {
        const parsed = JSON.parse(value);

        if (Array.isArray(parsed)) return parsed;
    } catch (error) {
        // Keep normal string values
    }

    return [value];
};

// ==========================================
// GET ALL ACTIVE PRODUCTS
// ==========================================

exports.getProducts = async (req, res) => {
    try {
        const products = await Product.find({
            isActive: true
        }).sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: products.length,
            products
        });

    } catch (error) {
        console.error("Get products error:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// ==========================================
// GET ONLY ACTIVE OFFERS
// ==========================================

exports.getOffers = async (req, res) => {
    try {
        const now = new Date();

        const offers = await Product.find({
            isActive: true,
            isOffer: true,
            stock: { $gt: 0 },

            $and: [
                {
                    $or: [
                        { offerStartAt: null },
                        { offerStartAt: { $exists: false } },
                        { offerStartAt: { $lte: now } }
                    ]
                },
                {
                    $or: [
                        { offerEndAt: null },
                        { offerEndAt: { $exists: false } },
                        { offerEndAt: { $gte: now } }
                    ]
                }
            ]

        }).sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: offers.length,
            products: offers
        });

    } catch (error) {
        console.error("Get offers error:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// ==========================================
// GET SINGLE PRODUCT
// ==========================================

exports.getProductBySlug = async (req, res) => {
    try {
        const product = await Product.findOne({
            slug: req.params.slug,
            isActive: true
        });

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found"
            });
        }

        return res.status(200).json({
            success: true,
            product
        });

    } catch (error) {
        console.error("Get product error:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// ==========================================
// CREATE PRODUCT OR OFFER
// ==========================================

exports.createProduct = async (req, res) => {
    try {
        const {
            name,
            description,
            category,
            brand,
            price,
            originalPrice,
            offerPrice,
            stock,
            variants,
            features,
            specs,
            isFeatured,
            isOffer,
            offerStartAt,
            offerEndAt
        } = req.body;

        // Validate required fields
        if (
            !name ||
            !description ||
            !category ||
            price === undefined ||
            price === ""
        ) {
            return res.status(400).json({
                success: false,
                message: "Required product details are missing"
            });
        }

        const markedAsOffer = toBoolean(isOffer);

        const numericPrice = Number(price);
        const numericOriginal = Number(originalPrice || 0);
        const numericOffer = Number(offerPrice || 0);
        const numericStock = Number(stock || 0);

        // Validate numbers
        if (
            !Number.isFinite(numericPrice) ||
            numericPrice < 0 ||
            !Number.isFinite(numericStock) ||
            numericStock < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid price or stock quantity"
            });
        }

        // Validate offer prices
        if (markedAsOffer) {
            if (
                numericOriginal <= 0 ||
                numericOffer <= 0 ||
                numericOffer >= numericOriginal
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Discounted price must be lower than original price"
                });
            }

            if (numericStock <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "Offer stock must be greater than zero"
                });
            }
        }

        // Validate dates
        const startDate = offerStartAt
            ? new Date(offerStartAt)
            : null;

        const endDate = offerEndAt
            ? new Date(offerEndAt)
            : null;

        if (
            (startDate && Number.isNaN(startDate.getTime())) ||
            (endDate && Number.isNaN(endDate.getTime()))
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid offer dates"
            });
        }

        if (
            startDate &&
            endDate &&
            endDate <= startDate
        ) {
            return res.status(400).json({
                success: false,
                message: "Offer end date must be after start date"
            });
        }

        // Generate unique slug
        const slugBase = name
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "");

        const slug = `${slugBase}-${Date.now()}`;

        // Get uploaded images
        const images = Array.isArray(req.files)
            ? req.files.map(file => `/uploads/${file.filename}`)
            : [];

        // Parse arrays
        const productVariants = toArray(variants);
        const productFeatures = toArray(features);

        // Parse specifications
        let productSpecs = {};

        if (specs) {
            try {
                productSpecs =
                    typeof specs === "string"
                        ? JSON.parse(specs)
                        : specs;
            } catch (error) {
                productSpecs = {};
            }
        }

        // Create MongoDB product
        const product = await Product.create({
            name: name.trim(),
            slug,
            description,
            category,
            brand: brand || "",

            price: markedAsOffer
                ? numericOffer
                : numericPrice,

            originalPrice: numericOriginal,
            offerPrice: numericOffer,

            stock: numericStock,

            variants: productVariants,
            features: productFeatures,
            specs: productSpecs,
            images,

            isFeatured: toBoolean(isFeatured),

            isOffer: markedAsOffer,

            offerStartAt: markedAsOffer
                ? startDate
                : null,

            offerEndAt: markedAsOffer
                ? endDate
                : null,

            isActive: true
        });

        console.log("PRODUCT CREATED:", {
            name: product.name,
            isOffer: product.isOffer,
            stock: product.stock
        });

        return res.status(201).json({
            success: true,
            message: markedAsOffer
                ? "Offer created successfully"
                : "Product added successfully",
            product
        });

    } catch (error) {
        console.error("Create product error:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// ==========================================
// EDIT / UPDATE PRODUCT
// ==========================================

exports.updateProduct = async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found"
            });
        }

        const {
            name,
            description,
            category,
            brand,
            price,
            originalPrice,
            offerPrice,
            stock,
            variants,
            features,
            specs,
            isFeatured,
            isOffer,
            isActive,
            offerStartAt,
            offerEndAt,
            existingImages
        } = req.body;

        // Update basic details
        if (name !== undefined) {
            if (!name.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Product name cannot be empty"
                });
            }

            product.name = name.trim();
        }

        if (description !== undefined) {
            product.description = description;
        }

        if (category !== undefined) {
            product.category = category;
        }

        if (brand !== undefined) {
            product.brand = brand;
        }

        // Update price
        if (price !== undefined) {
            const numericPrice = Number(price);

            if (
                !Number.isFinite(numericPrice) ||
                numericPrice < 0
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid product price"
                });
            }

            product.price = numericPrice;
        }

        if (originalPrice !== undefined) {
            product.originalPrice = Number(originalPrice || 0);
        }

        if (offerPrice !== undefined) {
            product.offerPrice = Number(offerPrice || 0);
        }

        // Update stock
        if (stock !== undefined) {
            const numericStock = Number(stock);

            if (
                !Number.isFinite(numericStock) ||
                numericStock < 0
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid stock quantity"
                });
            }

            product.stock = numericStock;
        }

        // Update variants and features
        if (variants !== undefined) {
            product.variants = toArray(variants);
        }

        if (features !== undefined) {
            product.features = toArray(features);
        }

        // Update specifications
        if (specs !== undefined) {
            try {
                product.specs = typeof specs === "string"
                    ? JSON.parse(specs)
                    : specs;
            } catch (error) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid specifications format"
                });
            }
        }

        // Update Boolean fields
        if (isFeatured !== undefined) {
            product.isFeatured = toBoolean(isFeatured);
        }

        if (isOffer !== undefined) {
            product.isOffer = toBoolean(isOffer);
        }

        if (isActive !== undefined) {
            product.isActive = toBoolean(isActive);
        }

        // Update offer dates
        if (offerStartAt !== undefined) {
            product.offerStartAt = offerStartAt
                ? new Date(offerStartAt)
                : null;
        }

        if (offerEndAt !== undefined) {
            product.offerEndAt = offerEndAt
                ? new Date(offerEndAt)
                : null;
        }

        // Validate offer settings
        if (product.isOffer) {
            if (
                product.originalPrice <= 0 ||
                product.offerPrice <= 0 ||
                product.offerPrice >= product.originalPrice
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Offer price must be lower than original price"
                });
            }

            if (product.stock <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "Offer stock must be greater than zero"
                });
            }

            const startDate = product.offerStartAt;
            const endDate = product.offerEndAt;

            if (
                startDate &&
                Number.isNaN(new Date(startDate).getTime())
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid offer start date"
                });
            }

            if (
                endDate &&
                Number.isNaN(new Date(endDate).getTime())
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid offer end date"
                });
            }

            if (
                startDate &&
                endDate &&
                new Date(endDate) <= new Date(startDate)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Offer end date must be after start date"
                });
            }

            // Keep product price equal to discounted price
            product.price = product.offerPrice;

        } else {
            product.offerStartAt = null;
            product.offerEndAt = null;
        }

        // Keep selected existing images
        if (existingImages !== undefined) {
            product.images = toArray(existingImages);
        }

        // Add newly uploaded images
        if (Array.isArray(req.files) && req.files.length > 0) {
            const newImages = req.files.map(
                file => `/uploads/${file.filename}`
            );

            product.images = [
                ...(product.images || []),
                ...newImages
            ];
        }

        await product.save();

        return res.status(200).json({
            success: true,
            message: "Product updated successfully",
            product
        });

    } catch (error) {
        console.error("Update product error:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// ==========================================
// ACTIVATE / DEACTIVATE OFFER
// ==========================================

exports.updateOfferStatus = async (req, res) => {
    try {
        const { isActive } = req.body;

        if (typeof isActive !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "isActive must be true or false"
            });
        }

        const product = await Product.findOneAndUpdate(
            {
                _id: req.params.id,
                isOffer: true
            },
            {
                $set: { isActive }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Offer not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: isActive
                ? "Offer activated successfully"
                : "Offer deactivated successfully",
            product
        });

    } catch (error) {
        console.error("Update offer status error:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};