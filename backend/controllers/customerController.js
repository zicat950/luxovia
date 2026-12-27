const Customer = require("../models/customer");
const Order = require("../models/order");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// CUSTOMER REGISTER
exports.registerCustomer = async (req, res) => {
  try {
    const { name, email, phone, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required."
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters."
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existing = await Customer.findOne({
      email: normalizedEmail
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists."
      });
    }

    const customer = await Customer.create({
      name: name.trim(),
      email: normalizedEmail,
      phone: phone || "",
      password
    });

    const token = jwt.sign(
      {
        id: customer._id,
        type: "customer"
      },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    return res.status(201).json({
      success: true,
      message: "Account created successfully.",
      token,
      customer: {
        id: customer._id,
        name: customer.name,
        email: customer.email,
        phone: customer.phone
      }
    });

  } catch (error) {
    console.error("Customer registration:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create your account."
    });
  }
};


// CUSTOMER LOGIN
exports.loginCustomer = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required."
      });
    }

    const customer = await Customer.findOne({
      email: email.trim().toLowerCase()
    }).select("+password");

    if (!customer) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    const matched = await bcrypt.compare(
      password,
      customer.password
    );

    if (!matched) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    const token = jwt.sign(
      {
        id: customer._id,
        type: "customer"
      },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    return res.json({
      success: true,
      message: "Login successful.",
      token,
      customer: {
        id: customer._id,
        name: customer.name,
        email: customer.email,
        phone: customer.phone
      }
    });

  } catch (error) {
    console.error("Customer login:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to log in."
    });
  }
};


// CUSTOMER PROFILE
exports.getCustomerProfile = async (req, res) => {
  try {
    const customer = await Customer.findById(req.customerId)
      .select("-password");

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer account not found."
      });
    }

    return res.json({
      success: true,
      customer
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve customer profile."
    });
  }
};


// CUSTOMER MY ORDERS
exports.getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({
      customerId: req.customerId
    })
      .sort({ createdAt: -1 })
      .select(
        "orderNumber items total currency paymentMethod paymentStatus orderStatus createdAt"
      );

    return res.json({
      success: true,
      count: orders.length,
      orders
    });

  } catch (error) {
    console.error("Customer orders:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve your orders."
    });
  }
};


// CUSTOMER SINGLE ORDER
exports.getMyOrderDetails = async (req, res) => {
  try {
    const order = await Order.findOne({
      _id: req.params.id,
      customerId: req.customerId
    }).select("-__v");

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found."
      });
    }

    return res.json({
      success: true,
      order
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve order details."
    });
  }
};