const mongoose = require("mongoose");

const cartSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      unique: true,
      index: true
    },

    items: {
      type: [
        {
          key: { type: String, default: "" },
          id: { type: String, required: true },
          variant: { type: String, default: "Standard" },
          qty: { type: Number, required: true, min: 1 }
        }
      ],
      default: []
    }
  },
  { timestamps: true }
);

module.exports =
  mongoose.models.Cart || mongoose.model("Cart", cartSchema);