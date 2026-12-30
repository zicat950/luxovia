const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");

require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5000;

// ========================================
// MIDDLEWARE
// ========================================

const allowedOrigins = [
  "https://luxovia.in",
  "https://www.luxovia.in",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:5500",
  "http://127.0.0.1:5500",
  "https://zicat950.github.io"
];

const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests without an Origin header.
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    console.error(`CORS blocked origin: ${origin}`);
    return callback(new Error(`Origin not allowed by CORS: ${origin}`));
  },

  credentials: true,

  methods: [
    "GET",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "OPTIONS"
  ],

  allowedHeaders: [
    "Content-Type",
    "Authorization"
  ]
};

app.use(cors(corsOptions));

app.use(express.json({
  limit: "10mb"
}));

app.use(express.urlencoded({
  extended: true,
  limit: "10mb"
}));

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
const cartRoutes = require("./routes/cartRoutes");
const wishlistRoutes = require("./routes/wishlistRoutes");

// ========================================
// REGISTER API ROUTES
// ========================================

app.use("/api/products", productRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/checkout", checkoutRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/wishlist", wishlistRoutes);

// ========================================
// HEALTH CHECK
// ========================================

app.get("/", (req, res) => {
  res.status(200).send(
    "LUXOVIA Backend is running successfully"
  );
});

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

  const isCorsError =
    err.message?.includes("not allowed by CORS");

  res.status(
    isCorsError ? 403 : (err.status || 500)
  ).json({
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

mongoose
  .connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 15000
  })

  .then(() => {
    console.log(
      "MongoDB Connected Successfully"
    );

    app.listen(PORT, "0.0.0.0", () => {
      console.log("--------------------------------");
      console.log(
        `LUXOVIA server running on port ${PORT}`
      );
      console.log("--------------------------------");

      console.log("Allowed frontend origins:");

      allowedOrigins.forEach((origin) => {
        console.log(` - ${origin}`);
      });

      console.log("--------------------------------");
      console.log("Customer API:  /api/customers");
      console.log("Admin API:     /api/admin");
      console.log("Products API:  /api/products");
      console.log("Payments API:  /api/payments");
      console.log("Checkout API:  /api/checkout");
      console.log("Orders API:    /api/orders");
      console.log("Cart API:      /api/cart");
      console.log("Wishlist API:  /api/wishlist");

      console.log("--------------------------------");
    });
  })

  .catch((error) => {
    console.error(
      "MongoDB Connection Error:",
      error
    );

    process.exit(1);
  });
