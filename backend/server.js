const dotenv = require("dotenv");
dotenv.config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const connectDB = require("./config/db");

// Import routes
const productRoutes = require("./routes/productRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const checkoutRoutes = require("./routes/checkoutRoutes");
const orderRoutes = require("./routes/orderRoutes");

const app = express();

// Middleware
app.use(cors({
    origin: true,
    credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static image uploads
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Backend health check
app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "LUXOVIA Backend Running!"
    });
});

// Product API
app.use("/api/products", productRoutes);

// Payment configuration API
app.use("/api/payments", paymentRoutes);

// Checkout API
app.use("/api/checkout", checkoutRoutes);

// Order tracking API
app.use("/api/orders", orderRoutes);

// Global error handler
app.use((err, req, res, next) => {
    console.error("Backend Error:", err);

    res.status(err.status || 500).json({
        success: false,
        message: err.message || "Internal server error"
    });
});

// Start server
const startServer = async () => {
    try {
        await connectDB();

        const PORT = process.env.PORT || 5000;

        app.listen(PORT, "0.0.0.0", () => {
            console.log("--------------------------------");
            console.log("LUXOVIA BACKEND STARTED");
            console.log(`Server: http://localhost:${PORT}`);
            console.log(`Products: http://localhost:${PORT}/api/products`);
            console.log(`Payments: http://localhost:${PORT}/api/payments/config`);
            console.log(`Checkout: http://localhost:${PORT}/api/checkout/session`);
            console.log(`Orders: http://localhost:${PORT}/api/orders`);
            console.log("--------------------------------");
        });

    } catch (error) {
        console.error("Backend startup failed:", error);
        process.exit(1);
    }
};

startServer();