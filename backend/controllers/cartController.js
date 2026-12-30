const Cart = require("../models/cart");

exports.getCart = async (req, res) => {
  try {
    const cart = await Cart.findOne({
      customerId: req.customerId
    });

    return res.status(200).json({
      success: true,
      items: cart ? cart.items : []
    });
  } catch (error) {
    console.error("Get cart error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load cart."
    });
  }
};

exports.updateCart = async (req, res) => {
  try {
    const items = req.body.items;

    if (!Array.isArray(items)) {
      return res.status(400).json({
        success: false,
        message: "Cart items must be an array."
      });
    }

    const cleanItems = [];

    for (const item of items) {
      const id = String(item.id || "").trim();
      const qty = Number(item.qty);
      const variant = String(item.variant || "Standard").trim();

      if (!id || !Number.isInteger(qty) || qty < 1) {
        return res.status(400).json({
          success: false,
          message: "Invalid cart item."
        });
      }

      cleanItems.push({
        key: String(item.key || `${id}::${variant}`),
        id,
        variant,
        qty
      });
    }

    const cart = await Cart.findOneAndUpdate(
      { customerId: req.customerId },
      {
        $set: {
          items: cleanItems
        }
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true
      }
    );

    return res.status(200).json({
      success: true,
      message: "Cart updated successfully.",
      items: cart.items
    });
  } catch (error) {
    console.error("Update cart error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update cart."
    });
  }
};