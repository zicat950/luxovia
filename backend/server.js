const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");

require("dotenv").config();

const app = express();


// ========================================
// CONFIGURATION
// ========================================

const PORT = process.env.PORT || 5000;


// ========================================
// MIDDLEWARE
// ========================================

// Frontend URLs
const allowedOrigins = [
    process.env.FRONTEND_URL,
    "http://localhost:5173",
    "http://127.0.0.1:5173"
].filter(Boolean);

// CORS
app.use(cors({
    origin: function (origin, callback) {

        // Allow requests without origin (Postman, server requests)
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }

        console.error("Blocked CORS origin:", origin);

        return callback(
            new Error("Not allowed by CORS")
        );
    },

    credentials: true
}));

// Request body parsing
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({
    extended: true,
    limit: "10mb"
}));

// Static product uploads
app.use(
    "/uploads",
    express.static(path.join(__dirname, "uploads"))
);


// ========================================
// IMPORT ROUTES
// ========================================

const productRoutes = require("./routes/productRoutes");

const paymentRoutes = require("./routes/paymentRoutes");

const checkoutRoutes = require("./routes/checkoutRoutes");

const orderRoutes = require("./routes/orderRoutes");

const adminRoutes = require("./routes/adminRoutes");

const customerRoutes = require("./routes/customerRoutes");


// ========================================
// REGISTER API ROUTES
// ========================================

// Product management
app.use("/api/products", productRoutes);

// Payment management
app.use("/api/payments", paymentRoutes);

// Checkout and PayPal
app.use("/api/checkout", checkoutRoutes);

// Customer orders and tracking
app.use("/api/orders", orderRoutes);

// Admin login and dashboard
app.use("/api/admin", adminRoutes);

// Customer registration and login
app.use("/api/customers", customerRoutes);


// ========================================
// MAIN HEALTH CHECK
// ========================================

app.get("/", (req, res) => {

    res.status(200).send(
        "LUXOVIA Backend is running successfully"
    );

});


// ========================================
// API HEALTH CHECK
// ========================================

app.get("/api/health", (req, res) => {

    res.status(200).json({

        success: true,

        message: "LUXOVIA API is working",

        database:
            mongoose.connection.readyState === 1
                ? "connected"
                : "disconnected",

        server: "running",

        timestamp: new Date().toISOString()

    });

});


// ========================================
// CUSTOMER API CHECK
// ========================================

app.get("/api/customers/health", (req, res) => {

    res.status(200).json({

        success: true,

        message: "Customer API is available"

    });

});


// ========================================
// ADMIN API CHECK
// ========================================

app.get("/api/admin/health", (req, res) => {

    res.status(200).json({

        success: true,

        message: "Admin API is available"

    });

});


// ========================================
// 404 HANDLER
// ========================================

app.use((req, res) => {

    console.log(
        `404 - ${req.method} ${req.originalUrl}`
    );

    res.status(404).json({

        success: false,

        message: `Route not found: ${req.method} ${req.originalUrl}`

    });

});


// ========================================
// GLOBAL ERROR HANDLER
// ========================================

app.use((err, req, res, next) => {

    console.error("Server Error:", err);

    const statusCode = err.status || 500;

    res.status(statusCode).json({

        success: false,

        message:
            err.message ||
            "Something went wrong on the server"

    });

});


// ========================================
// DATABASE CONNECTION
// ========================================

if (!process.env.MONGODB_URI) {

    console.error(
        "MONGODB_URI is missing in environment variables"
    );

    process.exit(1);

}


// MongoDB connection events

mongoose.connection.on("connected", () => {

    console.log("MongoDB connection established");

});

mongoose.connection.on("error", (error) => {

    console.error(
        "MongoDB Runtime Error:",
        error
    );

});

mongoose.connection.on("disconnected", () => {

    console.log("MongoDB Disconnected");

});


// ========================================
// START SERVER
// ========================================

mongoose.connect(process.env.MONGODB_URI, {

    serverSelectionTimeoutMS: 15000

})

.then(() => {

    console.log(
        "MongoDB Connected Successfully"
    );

    app.listen(PORT, "0.0.0.0", () => {

        console.log(
            `LUXOVIA server running on port ${PORT}`
        );

        console.log(
            "Customer API: /api/customers"
        );

        console.log(
            "Admin API: /api/admin"
        );

        console.log(
            "Products API: /api/products"
        );

        console.log(
            "Orders API: /api/orders"
        );

    });

})

.catch((error) => {

    console.error(
        "MongoDB Connection Error:",
        error
    );

    process.exit(1);

});