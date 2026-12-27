const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");

require("dotenv").config();

const app = express();

// ===============================
// MIDDLEWARE
// ===============================

app.use(cors({
    origin: true,
    credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
    "/uploads",
    express.static(path.join(__dirname, "uploads"))
);

// ===============================
// IMPORT ROUTES
// ===============================

const productRoutes = require("./routes/productRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const checkoutRoutes = require("./routes/checkoutRoutes");
const orderRoutes = require("./routes/orderRoutes");
const adminRoutes = require("./routes/adminRoutes");
const customerRoutes = require("./routes/customerRoutes");

// ===============================
// REGISTER ROUTES
// ===============================

app.use("/api/products", productRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/checkout", checkoutRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/customers", customerRoutes);

// ===============================
// HEALTH CHECK
// ===============================

app.get("/", (req, res) => {
    res.status(200).send(
        "LUXOVIA Backend is running successfully"
    );
});

// ===============================
// API HEALTH CHECK
// ===============================

app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "LUXOVIA API is working",
        database:
            mongoose.connection.readyState === 1
                ? "connected"
                : "disconnected"
    });
});

// ===============================
// 404 HANDLER
// ===============================

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: `Route not found: ${req.method} ${req.originalUrl}`
    });
});

// ===============================
// GLOBAL ERROR HANDLING
// ===============================

app.use((err, req, res, next) => {
    console.error("Server Error:", err);

    res.status(err.status || 500).json({
        success: false,
        message:
            err.message || "Something went wrong on the server"
    });
});

// ===============================
// DATABASE CONNECTION
// ===============================

const PORT = process.env.PORT || 5000;

if (!process.env.MONGODB_URI) {
    console.error("MONGODB_URI is missing in .env file");
    process.exit(1);
}

mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 15000
})
.then(() => {
    console.log("MongoDB Connected Successfully");

    app.listen(PORT, "0.0.0.0", () => {
        console.log(
            `LUXOVIA server running on port ${PORT}`
        );
    });
})
.catch((error) => {
    console.error("MongoDB Connection Error:", error);
});
