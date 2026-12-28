const Customer = require("../models/customer");
const Order = require("../models/order");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

// =====================================
// 1. CUSTOMER REGISTRATION
// =====================================

const registerCustomer = async (req, res) => {
    try {
        const { name, email, phone, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Name, email and password are required."
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 6 characters."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const existingCustomer = await Customer.findOne({
            email: normalizedEmail
        });

        if (existingCustomer) {
            return res.status(409).json({
                success: false,
                message: "Email already registered. Please log in."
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
            message: "Registration successful.",
            token,
            customer: {
                id: customer._id,
                name: customer.name,
                email: customer.email,
                phone: customer.phone
            }
        });

    } catch (error) {
        console.error("Customer Registration Error:", error);

        return res.status(500).json({
            success: false,
            message: "Registration failed.",
            error: error.message
        });
    }
};


// =====================================
// 2. CUSTOMER LOGIN
// =====================================

const loginCustomer = async (req, res) => {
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

        const isMatch = await bcrypt.compare(
            password,
            customer.password
        );

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                success: false,
                message: "Server authentication is not configured."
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

        return res.status(200).json({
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
        console.error("Customer Login Error:", error);

        return res.status(500).json({
            success: false,
            message: "Login failed.",
            error: error.message
        });
    }
};


// =====================================
// 3. CUSTOMER PROFILE
// =====================================

const getCustomerProfile = async (req, res) => {
    try {
        const customer = await Customer.findById(req.customerId);

        if (!customer) {
            return res.status(404).json({
                success: false,
                message: "Customer not found."
            });
        }

        return res.status(200).json({
            success: true,
            customer: {
                id: customer._id,
                name: customer.name,
                email: customer.email,
                phone: customer.phone,
                createdAt: customer.createdAt
            }
        });

    } catch (error) {
        console.error("Customer Profile Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load customer profile."
        });
    }
};


// =====================================
// 4. CUSTOMER ORDER HISTORY
// =====================================

const getMyOrders = async (req, res) => {
    try {
        const orders = await Order.find({
            customerId: req.customerId,
            paymentStatus: "paid"
        })
            .sort({ createdAt: -1 })
            .select("-__v");

        return res.status(200).json({
            success: true,
            count: orders.length,
            orders
        });

    } catch (error) {
        console.error("Customer Orders Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load your orders."
        });
    }
};


// =====================================
// 5. CUSTOMER ORDER DETAILS
// =====================================

const getMyOrderDetails = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid order ID."
            });
        }

        const order = await Order.findOne({
            _id: id,
            customerId: req.customerId,
            paymentStatus: "paid"
        }).select("-__v");

        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Order not found."
            });
        }

        return res.status(200).json({
            success: true,
            order
        });

    } catch (error) {
        console.error("Order Details Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load order details."
        });
    }
};


// =====================================
// EXPORT FUNCTIONS
// =====================================

module.exports = {
    registerCustomer,
    loginCustomer,
    getCustomerProfile,
    getMyOrders,
    getMyOrderDetails
};