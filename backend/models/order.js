const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
    },

    // Customer account connection
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      default: null,
      index: true,
    },

    // Customer details
    customer: {
      name: { type: String, required: true },
      email: { type: String, required: true },
      phone: { type: String, required: true },
      country: { type: String, required: true },
      state: String,
      city: String,
      address: { type: String, required: true },
      postal: String,
    },

    // Ordered products
    items: [
      {
        productId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Product",
        },
        name: { type: String, required: true },
        image: String,
        variant: String,
        price: { type: Number, required: true },
        quantity: {
          type: Number,
          required: true,
          min: 1,
        },
      },
    ],

    // Price details
    subtotal: {
      type: Number,
      required: true,
    },
    shipping: {
      type: Number,
      default: 0,
    },
    tax: {
      type: Number,
      default: 0,
    },
    discount: {
      type: Number,
      default: 0,
    },
    total: {
      type: Number,
      required: true,
    },

    currency: {
      type: String,
      default: "INR",
      uppercase: true,
    },

    // Payment method
    paymentMethod: {
      type: String,
      enum: ["PAYPAL", "BANK_TRANSFER", "COD"],
      required: true,
    },

    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "refunded"],
      default: "pending",
    },

    // PayPal details
    paypalOrderId: {
      type: String,
      default: "",
    },

    paypalCaptureId: {
      type: String,
      default: "",
    },

    // Bank transfer details
    bankTransferReference: {
      type: String,
      default: "",
    },

    bankTransferProof: {
      type: String,
      default: "",
    },

    // Courier details
    courierName: {
      type: String,
      default: "",
      trim: true,
    },

    trackingNumber: {
      type: String,
      default: "",
      trim: true,
    },

    trackingUrl: {
      type: String,
      default: "",
      trim: true,
    },

    estimatedDelivery: {
      type: Date,
      default: null,
    },

    // Delivery tracking history
    trackingHistory: [
      {
        status: {
          type: String,
          enum: [
            "placed",
            "confirmed",
            "processing",
            "shipped",
            "out_for_delivery",
            "delivered",
            "cancelled",
          ],
          required: true,
        },

        note: {
          type: String,
          default: "",
          trim: true,
        },

        updatedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    // Order status
    orderStatus: {
      type: String,
      enum: [
        "placed",
        "confirmed",
        "processing",
        "shipped",
        "out_for_delivery",
        "delivered",
        "cancelled",
      ],
      default: "placed",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Order", orderSchema);