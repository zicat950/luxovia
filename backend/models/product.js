javascript
const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },

    description: {
      type: String,
      required: true
    },

    category: {
      type: String,
      required: true
    },

    brand: {
      type: String,
      default: ""
    },

    images: [{
      type: String
    }],

    price: {
      type: Number,
      required: true,
      min: 0
    },

    originalPrice: {
      type: Number,
      default: 0
    },

    offerPrice: {
      type: Number,
      default: 0
    },

    stock: {
      type: Number,
      default: 0,
      min: 0
    },

    variants: [{
      type: String
    }],

    features: [{
      type: String
    }],

    specs: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },

    rating: {
      type: Number,
      default: 0
    },

    reviewCount: {
      type: Number,
      default: 0
    },

    isFeatured: {
      type: Boolean,
      default: false
    },

    isActive: {
      type: Boolean,
      default: true
    },

    // EXCLUSIVE OFFER SETTINGS
    isOffer: {
      type: Boolean,
      default: false
    },

    offerStartAt: {
      type: Date,
      default: null
    },

    offerEndAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Product", productSchema);
