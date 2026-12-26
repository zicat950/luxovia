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

// Serve uploaded product images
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
// ===============================
// REGISTER ROUTES
// ===============================

app.use("/api/products", productRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/checkout", checkoutRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/admin", adminRoutes);
// ===============================
// HEALTH CHECK
// ===============================

app.get("/", (req, res) => {
  res.send("LUXOVIA Backend is running successfully");
});

// ===============================
// ERROR HANDLING
// ===============================

app.use((err, req, res, next) => {
  console.error("Server Error:", err);

  res.status(err.status || 500).json({
    success: false,
    message: err.message || "Something went wrong on the server"
  });
});

// ===============================
// DATABASE CONNECTION
// ===============================

const PORT = process.env.PORT || 5000;

mongoose.connect(process.env.MONGODB_URI, {
  serverSelectionTimeoutMS: 15000
})
.then(() => {
  console.log("MongoDB Connected Successfully");

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`LUXOVIA server running on port ${PORT}`);
  });
})
.catch((error) => {
  console.error("MongoDB Connection Error:", error);
});