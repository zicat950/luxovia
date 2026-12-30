const Wishlist = require("../models/wishlist");

exports.getWishlist = async (req, res) => {
  try {
    const wishlist = await Wishlist.findOne({
      customerId: req.customerId
    });

    return res.status(200).json({
      success: true,
      items: wishlist ? wishlist.items : []
    });
  } catch (error) {
    console.error("Get wishlist error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load wishlist."
    });
  }
};

exports.updateWishlist = async (req, res) => {
  try {
    const items = req.body.items;

    if (!Array.isArray(items)) {
      return res.status(400).json({
        success: false,
        message: "Wishlist items must be an array."
      });
    }

    const cleanItems = [
      ...new Set(
        items
          .filter((id) => typeof id === "string" || typeof id === "number")
          .map((id) => String(id).trim())
          .filter(Boolean)
      )
    ];

    const wishlist = await Wishlist.findOneAndUpdate(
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
      message: "Wishlist updated successfully.",
      items: wishlist.items
    });
  } catch (error) {
    console.error("Update wishlist error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update wishlist."
    });
  }
};