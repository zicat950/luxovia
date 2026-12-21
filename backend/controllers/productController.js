const Product = require("../models/product");

// GET ALL PRODUCTS
exports.getProducts = async (req, res) => {
    try {
        const products = await Product.find({ isActive: true })
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: products.length,
            products
        });
    } catch (error) {
        console.error("Get products error:", error);
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// GET SINGLE PRODUCT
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

        res.status(200).json({
            success: true,
            product
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// ADD NEW PRODUCT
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
            isFeatured
        } = req.body;

        if (!name || !description || !category || price === undefined) {
            return res.status(400).json({
                success: false,
                message: "Required product details are missing"
            });
        }

        const slug = name.toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "") + "-" + Date.now();

        const images = req.files
            ? req.files.map(file => `/uploads/${file.filename}`)
            : [];

        const product = await Product.create({
            name: name.trim(),
            slug,
            description,
            category,
            brand: brand || "",
            price: Number(price),
            originalPrice: Number(originalPrice || 0),
            offerPrice: Number(offerPrice || 0),
            stock: Number(stock || 0),
            variants: Array.isArray(variants)
                ? variants
                : variants ? [variants] : [],
            features: Array.isArray(features)
                ? features
                : features ? [features] : [],
            images,
            isFeatured: isFeatured === "true",
            isActive: true
        });

        res.status(201).json({
            success: true,
            message: "Product added successfully",
            product
        });

    } catch (error) {
        console.error("Create product error:", error);
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};