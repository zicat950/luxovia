const Order = require("../models/order");
const Product = require("../models/product");
const Customer = require("../models/customer");
const STATIC_PRODUCTS = require("../config/staticCatalogue");
const mongoose = require("mongoose");

// ========================================
// PAYPAL CONFIGURATION
// ========================================

const PAYPAL_BASE =
    process.env.PAYPAL_MODE === "live"
        ? "https://api-m.paypal.com"
        : "https://api-m.sandbox.paypal.com";

const PAYPAL_CURRENCIES = new Set([
    "USD", "EUR", "GBP", "CAD", "AUD", "JPY",
    "CHF", "SGD", "HKD", "NZD", "SEK", "DKK",
    "NOK", "PLN", "CZK", "HUF", "ILS", "MXN",
    "BRL", "PHP", "TWD", "THB", "MYR", "AED"
]);

const ZERO_DECIMAL = new Set(["JPY"]);

const roundMoney = (amount, currency) => {
    const digits = ZERO_DECIMAL.has(currency) ? 0 : 2;
    return Number(Number(amount).toFixed(digits));
};

// ========================================
// EXCHANGE RATE CACHE
// ========================================

let exchangeCache = {
    rates: null,
    updatedAt: 0
};

const getExchangeRates = async () => {
    const now = Date.now();

    if (
        exchangeCache.rates &&
        now - exchangeCache.updatedAt < 60 * 60 * 1000
    ) {
        return exchangeCache.rates;
    }

    const response = await fetch(
        "https://open.er-api.com/v6/latest/INR"
    );

    if (!response.ok) {
        throw new Error("Unable to fetch exchange rates");
    }

    const data = await response.json();

    if (!data.rates) {
        throw new Error("Invalid exchange rate response");
    }

    exchangeCache = {
        rates: data.rates,
        updatedAt: now
    };

    return data.rates;
};

// ========================================
// PAYPAL ACCESS TOKEN
// ========================================

const getPayPalAccessToken = async () => {
    const clientId = process.env.PAYPAL_CLIENT_ID;
    const clientSecret = process.env.PAYPAL_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
        throw new Error("PayPal credentials are missing");
    }

    const credentials = Buffer
        .from(`${clientId}:${clientSecret}`)
        .toString("base64");

    const response = await fetch(
        `${PAYPAL_BASE}/v1/oauth2/token`,
        {
            method: "POST",
            headers: {
                Authorization: `Basic ${credentials}`,
                "Content-Type": "application/x-www-form-urlencoded"
            },
            body: "grant_type=client_credentials"
        }
    );

    const data = await response.json();

    if (!response.ok || !data.access_token) {
        throw new Error("Unable to authenticate with PayPal");
    }

    return data.access_token;
};

// ========================================
// SHIPPING CALCULATION
// ========================================

const calculateShipping = (subtotal, country) => {
    const normalizedCountry = String(country || "")
        .trim()
        .toLowerCase();

    if (normalizedCountry === "india" && subtotal >= 5000) {
        return 0;
    }

    if (normalizedCountry === "india") {
        return 100;
    }

    return 500;
};

// ========================================
// BUILD ORDER ITEMS
// ========================================

const buildOrderItems = async (items) => {
    if (!Array.isArray(items) || items.length === 0) {
        throw new Error("Your cart is empty");
    }

    const orderItems = [];

    for (const item of items) {
        const quantity = Number(item.quantity);

        if (!Number.isInteger(quantity) || quantity < 1) {
            throw new Error("Invalid product quantity");
        }

        let product = null;

        if (
            item.productId &&
            mongoose.Types.ObjectId.isValid(item.productId)
        ) {
            product = await Product.findById(item.productId);
        }

        if (!product) {
            product = STATIC_PRODUCTS.find(
                p => String(p._id) === String(item.productId)
            );
        }

        if (!product) {
            throw new Error("Product not found");
        }

        const price = Number(
            product.offerPrice || product.price
        );

        if (!Number.isFinite(price) || price < 0) {
            throw new Error("Invalid product price");
        }

        if (
            product.stock !== undefined &&
            product.stock < quantity
        ) {
            throw new Error(
                `Insufficient stock for ${product.name}`
            );
        }

        orderItems.push({
            productId: product._id,
            name: product.name,
            image: product.images?.[0] || product.image || "",
            price,
            quantity,
            variant: item.variant || ""
        });
    }

    return orderItems;
};

// ========================================
// CREATE CHECKOUT SESSION
// ========================================

const createCheckoutSession = async (req, res) => {
    try {
        const {
            items,
            customer,
            currency = "INR",
            paymentMethod = "PAYPAL"
        } = req.body;

        // Validate customer details
        if (
            !customer ||
            !customer.name ||
            !customer.email ||
            !customer.phone ||
            !customer.address ||
            !customer.country
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide complete customer details."
            });
        }

        const selectedCurrency = String(currency).toUpperCase();

        if (
            !PAYPAL_CURRENCIES.has(selectedCurrency) &&
            selectedCurrency !== "INR"
        ) {
            return res.status(400).json({
                success: false,
                message: "Unsupported currency."
            });
        }

        if (!["PAYPAL", "BANK_TRANSFER"].includes(paymentMethod)) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment method."
            });
        }

        // PayPal does not support INR
        if (
            paymentMethod === "PAYPAL" &&
            selectedCurrency === "INR"
        ) {
            return res.status(400).json({
                success: false,
                message: "PayPal does not support INR. Select another currency."
            });
        }

        // Build order items
        const orderItems = await buildOrderItems(items);

        const subtotalINR = orderItems.reduce(
            (total, item) => total + item.price * item.quantity,
            0
        );

        const shippingINR = calculateShipping(
            subtotalINR,
            customer.country
        );

        const totalINR = subtotalINR + shippingINR;

        // Convert currency
        let exchangeRate = 1;

        if (selectedCurrency !== "INR") {
            const rates = await getExchangeRates();

            exchangeRate = rates[selectedCurrency];

            if (!exchangeRate) {
                throw new Error("Exchange rate unavailable.");
            }
        }

        const subtotal = roundMoney(
            subtotalINR * exchangeRate,
            selectedCurrency
        );

        const shipping = roundMoney(
            shippingINR * exchangeRate,
            selectedCurrency
        );

        const total = roundMoney(
            totalINR * exchangeRate,
            selectedCurrency
        );

        // Generate order number
        const orderNumber =
            "LUX-" +
            Date.now().toString(36).toUpperCase() +
            "-" +
            Math.random().toString(36).slice(2, 7).toUpperCase();

        // Create order
        const order = new Order({
            orderNumber,

            customer: {
                name: customer.name,
                email: customer.email.toLowerCase().trim(),
                phone: String(customer.phone).trim(),
                country: customer.country,
                state: customer.state || "",
                city: customer.city || "",
                address: customer.address,
                postal: customer.postal || ""
            },

            customerId: req.customer?._id || null,

            items: orderItems,

            subtotal,
            shipping,
            tax: 0,
            discount: 0,
            total,

            currency: selectedCurrency,

            paymentMethod,
            paymentStatus: "pending",
            orderStatus: "placed"
        });

        await order.save();

        // ========================================
        // BANK TRANSFER
        // ========================================

        if (paymentMethod === "BANK_TRANSFER") {
            return res.status(201).json({
                success: true,
                message: "Order created. Complete your bank transfer.",
                orderId: order._id,
                orderNumber: order.orderNumber,
                total: order.total,
                currency: order.currency
            });
        }

        // ========================================
        // PAYPAL CHECKOUT
        // ========================================

        const accessToken = await getPayPalAccessToken();

        const paypalResponse = await fetch(
            `${PAYPAL_BASE}/v2/checkout/orders`,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${accessToken}`
                },

                body: JSON.stringify({
                    intent: "CAPTURE",

                    purchase_units: [
                        {
                            reference_id: String(order._id),

                            amount: {
                                currency_code: selectedCurrency,
                                value: total.toFixed(
                                    ZERO_DECIMAL.has(selectedCurrency)
                                        ? 0
                                        : 2
                                )
                            }
                        }
                    ],

                    application_context: {
                        return_url:
                            `${process.env.BACKEND_URL}/api/checkout/capture?orderId=${order._id}`,

                        cancel_url:
                            `${process.env.FRONTEND_URL}/#/checkout?cancelled=true`
                    }
                })
            }
        );

        const paypalData = await paypalResponse.json();

        if (!paypalResponse.ok) {
            console.error("PayPal checkout error:", paypalData);
            throw new Error("Unable to create PayPal checkout.");
        }

        const approvalLink = paypalData.links?.find(
            link => link.rel === "approve"
        )?.href;

        if (!approvalLink) {
            throw new Error("PayPal approval link not found.");
        }

        order.paypalOrderId = paypalData.id;

        await order.save();

        return res.status(201).json({
            success: true,
            message: "PayPal checkout created.",
            orderId: order._id,
            orderNumber: order.orderNumber,
            approvalUrl: approvalLink
        });

    } catch (error) {
        console.error("Checkout error:", error);

        return res.status(400).json({
            success: false,
            message: error.message || "Checkout failed."
        });
    }
};
// ========================================
// CAPTURE AND VERIFY PAYPAL PAYMENT
// ========================================

const capturePayPalOrder = async (req, res) => {
    try {
        const { orderId, token } = req.query;

        if (!orderId || !token) {
            return res.status(400).send(
                "Missing PayPal order information."
            );
        }

        const order = await Order.findById(orderId);

        if (!order || order.paymentMethod !== "PAYPAL") {
            return res.status(404).send("Order not found.");
        }

        // Already paid
        if (order.paymentStatus === "paid") {
            return res.redirect(
                `${process.env.FRONTEND_URL}/#/order/${order._id}`
            );
        }

        // Verify PayPal order ID
        if (order.paypalOrderId !== token) {
            return res.status(400).send(
                "PayPal verification failed."
            );
        }

        const accessToken = await getPayPalAccessToken();

        // Capture PayPal payment
        const response = await fetch(
            `${PAYPAL_BASE}/v2/checkout/orders/${encodeURIComponent(token)}/capture`,
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({})
            }
        );

        const captureData = await response.json();

        if (!response.ok) {
            console.error("PayPal capture error:", captureData);

            return res.status(400).send(
                "PayPal payment capture failed."
            );
        }

        const capture =
            captureData.purchase_units?.[0]?.payments?.captures?.[0];

        // Verify payment status, currency and amount
        if (
            captureData.status !== "COMPLETED" ||
            capture?.status !== "COMPLETED" ||
            capture.amount?.currency_code !== order.currency ||
            Math.abs(
                Number(capture.amount?.value) - Number(order.total)
            ) > (ZERO_DECIMAL.has(order.currency) ? 0 : 0.01)
        ) {
            return res.status(400).send(
                "Payment verification failed."
            );
        }

        // Mark order as paid only after successful verification
        order.paymentStatus = "paid";
        order.orderStatus = "confirmed";
        order.paypalCaptureId = capture.id;

        await order.save();

        return res.redirect(
            `${process.env.FRONTEND_URL}/#/order/${order._id}`
        );

    } catch (error) {
        console.error("PayPal capture error:", error);

        return res.status(500).send(
            "Unable to verify PayPal payment."
        );
    }
};


// ========================================
// CUSTOMER: TRACK ORDER
// ========================================

const trackOrder = async (req, res) => {
    try {
        const orderNumber = String(req.body.orderNumber || "")
            .trim()
            .toUpperCase();

        const email = String(req.body.email || "")
            .trim()
            .toLowerCase();

        if (!orderNumber || !email) {
            return res.status(400).json({
                success: false,
                message: "Enter your order number and email."
            });
        }

        const order = await Order.findOne({
            orderNumber,
            "customer.email": email
        }).select("-__v");

        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Order not found. Check your details."
            });
        }

        return res.status(200).json({
            success: true,

            order: {
                orderNumber: order.orderNumber,
                items: order.items,
                subtotal: order.subtotal,
                shipping: order.shipping,
                total: order.total,
                currency: order.currency,
                paymentMethod: order.paymentMethod,
                paymentStatus: order.paymentStatus,
                orderStatus: order.orderStatus,
                createdAt: order.createdAt
            }
        });

    } catch (error) {
        console.error("Track order error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to track order."
        });
    }
};


// ========================================
// CUSTOMER: GET ORDER DETAILS
// ========================================

const getOrder = async (req, res) => {
    try {
        const order = await Order.findById(req.params.id)
            .select("-__v");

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
        console.error("Get order error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve order."
        });
    }
};
// ========================================
// ADMIN: GET ALL PAID ORDERS
// ========================================

const getAllOrders = async (req, res) => {
    try {
        const orders = await Order.find({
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
        console.error("Get all orders error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve orders."
        });
    }
};


// ========================================
// ADMIN: PENDING BANK TRANSFERS
// ========================================

const getPendingBankTransfers = async (req, res) => {
    try {
        const orders = await Order.find({
            paymentMethod: "BANK_TRANSFER",
            paymentStatus: "pending"
        })
            .sort({ createdAt: -1 })
            .select("-__v");

        return res.status(200).json({
            success: true,
            count: orders.length,
            orders
        });

    } catch (error) {
        console.error("Pending bank transfers error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve pending bank transfers."
        });
    }
};


// ========================================
// ADMIN: VERIFY BANK TRANSFER
// ========================================

const verifyBankTransfer = async (req, res) => {
    try {
        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Order not found."
            });
        }

        if (order.paymentMethod !== "BANK_TRANSFER") {
            return res.status(400).json({
                success: false,
                message: "This is not a bank transfer order."
            });
        }

        if (order.paymentStatus === "paid") {
            return res.status(409).json({
                success: false,
                message: "Payment is already verified."
            });
        }

        if (order.paymentStatus !== "pending") {
            return res.status(400).json({
                success: false,
                message: "This payment cannot be verified."
            });
        }

        order.paymentStatus = "paid";
        order.orderStatus = "confirmed";

        await order.save();

        return res.status(200).json({
            success: true,
            message: "Bank transfer verified successfully.",
            order
        });

    } catch (error) {
        console.error("Bank transfer verification error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to verify bank transfer."
        });
    }
};


// ========================================
// ADMIN: DASHBOARD STATISTICS
// ========================================

const getDashboardStats = async (req, res) => {
    try {
        const [
            totalOrders,
            paidOrders,
            pendingOrders,
            failedOrders,
            refundedOrders,
            revenueByCurrency
        ] = await Promise.all([

            Order.countDocuments(),

            Order.countDocuments({
                paymentStatus: "paid"
            }),

            Order.countDocuments({
                paymentStatus: "pending"
            }),

            Order.countDocuments({
                paymentStatus: "failed"
            }),

            Order.countDocuments({
                paymentStatus: "refunded"
            }),

            Order.aggregate([
                {
                    $match: {
                        paymentStatus: "paid"
                    }
                },
                {
                    $group: {
                        _id: "$currency",
                        revenue: {
                            $sum: "$total"
                        },
                        paidOrderCount: {
                            $sum: 1
                        }
                    }
                },
                {
                    $sort: {
                        _id: 1
                    }
                }
            ])
        ]);

        return res.status(200).json({
            success: true,

            stats: {
                totalOrders,
                totalRevenue: revenueByCurrency,
                paymentCleared: paidOrders,
                paymentPending: pendingOrders,
                paymentFailed: failedOrders,
                refunds: refundedOrders
            }
        });

    } catch (error) {
        console.error("Dashboard statistics error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve dashboard statistics."
        });
    }
};


// ========================================
// ADMIN: UPDATE ORDER STATUS
// ========================================

const updateOrderStatus = async (req, res) => {
    try {
        const { orderStatus } = req.body;

        const allowedStatuses = [
            "placed",
            "confirmed",
            "processing",
            "shipped",
            "out_for_delivery",
            "delivered",
            "cancelled"
        ];

        if (!allowedStatuses.includes(orderStatus)) {
            return res.status(400).json({
                success: false,
                message: "Invalid order status."
            });
        }

        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Order not found."
            });
        }

        if (order.paymentStatus !== "paid") {
            return res.status(400).json({
                success: false,
                message: "Only paid orders can be updated."
            });
        }

        order.orderStatus = orderStatus;

        await order.save();

        return res.status(200).json({
            success: true,
            message: "Order status updated successfully.",
            order
        });

    } catch (error) {
        console.error("Update order status error:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// ========================================
// EXPORT ALL CONTROLLERS
// ========================================

module.exports = {
    createCheckoutSession,
    capturePayPalOrder,
    trackOrder,
    getOrder,
    getAllOrders,
    getPendingBankTransfers,
    verifyBankTransfer,
    getDashboardStats,
    updateOrderStatus
};