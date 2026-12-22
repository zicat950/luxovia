const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

const app = express();

app.use(cors({
  origin: true,
  credentials: true
}));

app.use(express.json());

const PORT = process.env.PORT || 5000;

// Add your existing routes here
// Example:
// app.use("/api/products", productRoutes);
// app.use("/api/payments", paymentRoutes);
// app.use("/api/checkout", checkoutRoutes);
// app.use("/api/orders", orderRoutes);

// Start the server immediately
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});

// Connect to MongoDB separately
mongoose.connect(process.env.MONGODB_URI, {
  serverSelectionTimeoutMS: 15000
})
.then(() => {
  console.log("MongoDB Connected Successfully");
})
.catch((error) => {
  console.error("MongoDB Connection Error:", error);
});