const Admin = require("../models/admin");
const Customer = require("../models/customer");
const Order = require("../models/order");

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// =====================================
// 1. CREATE FIRST ADMIN
// =====================================

exports.createAdmin = async (req, res) => {
    try {
        const existingAdmin = await Admin.findOne();

        if (existingAdmin) {
            return res.status(403).json({
                success: false,
                message: "Admin already exists"
            });
        }

        const { name, email, password, setupKey } = req.body;

        if (!name || !email || !password || !setupKey) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            });
        }

        if (setupKey !== process.env.ADMIN_SETUP_KEY) {
            return res.status(401).json({
                success: false,
                message: "Invalid setup key"
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const admin = await Admin.create({
            name,
            email: email.toLowerCase().trim(),
            password: hashedPassword
        });

        return res.status(201).json({
            success: true,
            message: "Admin created successfully",
            admin: {
                id: admin._id,
                name: admin.name,
                email: admin.email
            }
        });

    } catch (error) {
        console.error("Create Admin Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create admin"
        });
    }
};


// =====================================
// 2. ADMIN LOGIN
// =====================================

exports.loginAdmin = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        const admin = await Admin.findOne({
            email: email.toLowerCase().trim()
        }).select("+password");

        if (!admin) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const isMatch = await bcrypt.compare(
            password,
            admin.password
        );

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                success: false,
                message: "Server authentication is not configured"
            });
        }

        const token = jwt.sign(
            {
                id: admin._id,
                role: admin.role
            },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        return res.json({
            success: true,
            message: "Login successful",
            token,
            admin: {
                id: admin._id,
                name: admin.name,
                email: admin.email,
                role: admin.role
            }
        });

    } catch (error) {
        console.error("Admin Login Error:", error);

        return res.status(500).json({
            success: false,
            message: "Login failed"
        });
    }
};


// =====================================
// 3. RESET ADMIN PASSWORD
// =====================================

exports.resetAdminPassword = async (req, res) => {
    try {
        const { email, newPassword, setupKey } = req.body;

        if (!email || !newPassword || !setupKey) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            });
        }

        if (setupKey !== process.env.ADMIN_SETUP_KEY) {
            return res.status(401).json({
                success: false,
                message: "Invalid setup key"
            });
        }

        if (newPassword.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters"
            });
        }

        const admin = await Admin.findOne({
            email: email.toLowerCase().trim()
        });

        if (!admin) {
            return res.status(404).json({
                success: false,
                message: "Admin not found"
            });
        }

        admin.password = await bcrypt.hash(newPassword, 12);

        await admin.save();

        return res.json({
            success: true,
            message: "Admin password reset successfully"
        });

    } catch (error) {
        console.error("Password Reset Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to reset password"
        });
    }
};


// =====================================
// 4. GET ALL CUSTOMERS
// =====================================

exports.getAllCustomers = async (req, res) => {
    try {
        const customers = await Customer.find()
            .select("-password")
            .sort({ createdAt: -1 })
            .lean();

        const customerIds = customers.map(customer => customer._id);

        const orderStats = await Order.aggregate([
            {
                $match: {
                    customerId: { $in: customerIds },
                    paymentStatus: "paid"
                }
            },
            {
                $group: {
                    _id: "$customerId",
                    totalOrders: { $sum: 1 },
                    totalSpent: { $sum: "$total" }
                }
            }
        ]);

        const statsMap = new Map(
            orderStats.map(item => [
                String(item._id),
                {
                    totalOrders: item.totalOrders,
                    totalSpent: item.totalSpent
                }
            ])
        );

        const result = customers.map(customer => {
            const stats = statsMap.get(String(customer._id)) || {
                totalOrders: 0,
                totalSpent: 0
            };

            return {
                id: customer._id,
                name: customer.name,
                email: customer.email,
                phone: customer.phone,
                joinedDate: customer.createdAt,
                totalOrders: stats.totalOrders,
                totalSpent: stats.totalSpent
            };
        });

        return res.status(200).json({
            success: true,
            count: result.length,
            customers: result
        });

    } catch (error) {
        console.error("Get Customers Error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load customers"
        });
    }
};