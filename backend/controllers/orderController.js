const Order = require("../models/order");
const Product = require("../models/product");
const Customer = require("../models/customer");
const STATIC_PRODUCTS = require("../config/staticCatalogue");

const PAYPAL_BASE =
    process.env.PAYPAL_MODE === "live"
        ? "https://api-m.paypal.com"
        : "https://api-m.sandbox.paypal.com";

<<<<<<< Updated upstream
// PayPal-supported currencies
=======
>>>>>>> Stashed changes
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

async function getExchangeRates() {
    const CACHE_TIME = 6 * 60 * 60 * 1000;

    if (
        exchangeCache.rates &&
        Date.now() - exchangeCache.updatedAt < CACHE_TIME
    ) {
        return exchangeCache.rates;
    }

    const response = await fetch(
        "https://open.er-api.com/v6/latest/INR"
    );

    if (!response.ok) {
        throw new Error("Unable to retrieve exchange rates.");
    }

    const data = await response.json();

    if (!data.rates) {
        throw new Error("Invalid exchange-rate response.");
    }

    exchangeCache = {
        rates: data.rates,
        updatedAt: Date.now()
    };

    return data.rates;
}

// ========================================
// PAYPAL ACCESS TOKEN
// ========================================

async function getPayPalAccessToken() {
    const clientId = process.env.PAYPAL_CLIENT_ID;
    const clientSecret = process.env.PAYPAL_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
        throw new Error(
            "PayPal credentials are missing from backend .env."
        );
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
        console.error("PayPal authentication failed:", data);
        throw new Error("Unable to authenticate with PayPal.");
    }

    return data.access_token;
}

// ========================================
// SHIPPING CALCULATION
// ========================================

function calculateShipping(country, shippingMethod, subtotal) {
    const zones = [
        {
            countries: ["IN"],
            freeOver: 1999,
            standard: 99,
            express: 249
        },
        {
            countries: ["AE", "SA", "QA", "KW", "BH", "OM"],
            freeOver: 7999,
            standard: 899,
            express: 1799
        },
        {
            countries: ["US", "CA"],
            freeOver: 8999,
            standard: 1199,
            express: 2499
        },
        {
            countries: [
                "GB", "DE", "FR", "IT", "ES", "NL",
                "IE", "BE", "AT", "PT", "SE", "CH",
                "DK", "FI", "NO"
            ],
            freeOver: 8999,
            standard: 1099,
            express: 2299
        },
        {
            countries: [
                "AU", "NZ", "SG", "MY", "JP", "CN", "HK"
            ],
            freeOver: 7999,
            standard: 999,
            express: 2099
        }
    ];

    const zone = zones.find(
        z => z.countries.includes(country)
    ) || {
        freeOver: 9999,
        standard: 1499,
        express: 2999
    };

    if (subtotal >= zone.freeOver) return 0;

    if (!["standard", "express"].includes(shippingMethod)) {
        throw new Error("Invalid shipping method.");
    }

    return zone[shippingMethod];
}

// ========================================
// BUILD ORDER ITEMS
// ========================================

async function buildOrderItems(items) {
    if (!Array.isArray(items) || items.length === 0) {
        throw new Error("Your cart is empty.");
    }

    if (items.length > 50) {
        throw new Error("Too many different products in one order.");
    }

    const orderItems = [];
    let subtotal = 0;

    for (const item of items) {
        const id = String(item.id || "");
        const quantity = Number(item.qty);

        if (
            !id ||
            !Number.isSafeInteger(quantity) ||
            quantity < 1 ||
            quantity > 20
        ) {
            throw new Error("Invalid product or quantity.");
        }

        const staticProduct = STATIC_PRODUCTS.find(
            product => product.id === id
        );

        if (staticProduct) {
            if (staticProduct.stock < quantity) {
                throw new Error(
                    `${staticProduct.name} is out of stock or has insufficient stock.`
                );
            }

            orderItems.push({
                name: staticProduct.name,
                image: "",
                variant: String(item.variant || ""),
                price: staticProduct.price,
                quantity
            });

            subtotal += staticProduct.price * quantity;
            continue;
        }

        if (!/^[a-f\d]{24}$/i.test(id)) {
            throw new Error(`Invalid product: ${id}`);
        }

        const product = await Product.findOne({
            _id: id,
            isActive: true
        });

        if (!product) {
            throw new Error("One of your products is unavailable.");
        }

        if (product.stock < quantity) {
            throw new Error(
                `${product.name} has insufficient stock.`
            );
        }

        const price = Number(
            product.offerPrice > 0
                ? product.offerPrice
                : product.price
        );

        orderItems.push({
            productId: product._id,
            name: product.name,
            image: product.images?.[0] || "",
            variant: String(item.variant || ""),
            price,
            quantity
        });

        subtotal += price * quantity;
    }

    return {
        orderItems,
        subtotal: roundMoney(subtotal, "INR")
    };
}

<<<<<<< Updated upstream
// CREATE CHECKOUT SESSION
=======
// ========================================
// CREATE CHECKOUT
// ========================================

>>>>>>> Stashed changes
const createCheckoutSession = async (req, res) => {
    try {
        const {
            items,
            customer,
            shippingMethod,
            paymentMethod,
            displayCurrency,
            cancelUrl
        } = req.body;

        if (
            !customer ||
            !customer.name ||
            !customer.email ||
            !customer.phone ||
            !customer.country ||
            !customer.address
        ) {
            return res.status(400).json({
                success: false,
                message: "Please complete your delivery details."
            });
        }

        // ====================================
        // LINK LOGGED-IN CUSTOMER ACCOUNT
        // ====================================

        let linkedCustomerId = null;

        if (req.customerId) {
            const account = await Customer.findById(
                req.customerId
            ).select("email");

            if (!account) {
                return res.status(401).json({
                    success: false,
                    message: "Customer account not found. Please log in again."
                });
            }

            const checkoutEmail = String(customer.email)
                .trim()
                .toLowerCase();

            if (checkoutEmail !== account.email) {
                return res.status(403).json({
                    success: false,
                    message: "Checkout email must match your logged-in customer account."
                });
            }

            linkedCustomerId = account._id;
        }

        const country = String(customer.country).toUpperCase();

        if (!/^[A-Z]{2}$/.test(country)) {
            return res.status(400).json({
                success: false,
                message: "Invalid delivery country."
            });
        }

<<<<<<< Updated upstream
        if (
            !["PAYPAL", "BANK_TRANSFER"].includes(paymentMethod)
        ) {
=======
        if (!["PAYPAL", "BANK_TRANSFER"].includes(paymentMethod)) {
>>>>>>> Stashed changes
            return res.status(400).json({
                success: false,
                message: "Invalid payment method."
            });
        }

        const currency = String(displayCurrency || "").toUpperCase();

        if (
            paymentMethod === "PAYPAL" &&
            !PAYPAL_CURRENCIES.has(currency)
        ) {
            return res.status(400).json({
                success: false,
                message: `PayPal checkout does not support ${currency}.`
            });
        }

        const {
            items: orderItems,
            subtotal
        } = await buildOrderItems(items);

        const shippingINR = calculateShipping(
            country,
            shippingMethod,
            subtotal
        );

        const rates = paymentMethod === "PAYPAL"
            ? await getExchangeRates()
            : null;

        const chargeCurrency =
            paymentMethod === "BANK_TRANSFER" ? "INR" : currency;

        const rate =
            paymentMethod === "BANK_TRANSFER"
                ? 1
                : Number(rates[currency]);

        if (!Number.isFinite(rate) || rate <= 0) {
            throw new Error("Exchange rate unavailable.");
        }

        const shipping = roundMoney(
            shippingINR * rate,
            chargeCurrency
        );

        const convertedSubtotal = roundMoney(
            subtotal * rate,
            chargeCurrency
        );

        const tax = 0;
        const discount = 0;

        const total = roundMoney(
            convertedSubtotal + shipping + tax - discount,
            chargeCurrency
        );

        if (!Number.isFinite(total) || total <= 0) {
            throw new Error("Invalid order total.");
        }

        const orderNumber =
            "LX" +
            Date.now().toString() +
            Math.floor(1000 + Math.random() * 9000);

        // ====================================
        // CREATE ORDER
        // ====================================

        const order = await Order.create({
            orderNumber,

            // NEW: CUSTOMER ACCOUNT ID
            customerId: linkedCustomerId,

            customer: {
                name: String(customer.name).trim(),
                email: String(customer.email).trim().toLowerCase(),
                phone: String(customer.phone).trim(),
                country,
                state: String(customer.state || "").trim(),
                city: String(customer.city || "").trim(),
                address: String(customer.address).trim(),
                postal: String(customer.postal || "").trim()
            },

            items: orderItems,
            subtotal: convertedSubtotal,
            shipping,
            tax,
            discount,
            total,
            currency: chargeCurrency,

            paymentMethod,
            paymentStatus: "pending",
            orderStatus: "placed"
        });

<<<<<<< Updated upstream
        // BANK TRANSFER
=======
        // ====================================
        // BANK TRANSFER
        // ====================================

        // Remains pending until Admin verifies it.
>>>>>>> Stashed changes
        if (paymentMethod === "BANK_TRANSFER") {
            return res.status(201).json({
                success: true,
                paymentMethod: "BANK_TRANSFER",
                orderId: order._id.toString(),
                orderNumber: order.orderNumber,
                paymentStatus: "pending",
                message:
                    "Order placed. Your bank transfer will be verified before payment is confirmed."
            });
        }

<<<<<<< Updated upstream
        // PAYPAL CHECKOUT
=======
        // ====================================
        // PAYPAL CHECKOUT
        // ====================================

>>>>>>> Stashed changes
        const accessToken = await getPayPalAccessToken();

        const backendUrl =
            process.env.BACKEND_URL ||
            `http://127.0.0.1:${process.env.PORT || 5000}`;

        const frontendUrl = process.env.FRONTEND_URL;

        if (!frontendUrl || !cancelUrl) {
            throw new Error("Checkout return URLs are not configured.");
        }

        const paypalResponse = await fetch(
            `${PAYPAL_BASE}/v2/checkout/orders`,
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    "Content-Type": "application/json",
                    "PayPal-Request-Id": `luxovia-${order._id}`
                },

                body: JSON.stringify({
                    intent: "CAPTURE",

                    purchase_units: [
                        {
                            reference_id: order._id.toString(),
                            custom_id: order.orderNumber,
                            description: `LUXOVIA order ${order.orderNumber}`,

                            amount: {
                                currency_code: chargeCurrency,
                                value: total.toFixed(
                                    ZERO_DECIMAL.has(chargeCurrency) ? 0 : 2
                                )
                            }
                        }
                    ],

                    application_context: {
                        brand_name: "LUXOVIA",
                        user_action: "PAY_NOW",

                        return_url:
                            `${backendUrl}/api/checkout/capture?orderId=${order._id}`,

                        cancel_url: cancelUrl
                    }
                })
            }
        );

        const paypalData = await paypalResponse.json();

        if (!paypalResponse.ok) {
            console.error("PayPal create order error:", paypalData);
            throw new Error(
                paypalData.message || "Unable to create PayPal checkout."
            );
        }

        const approvalLink = paypalData.links?.find(
            link => link.rel === "approve"
        )?.href;

        if (!approvalLink) {
            throw new Error("PayPal approval link was not returned.");
        }

        order.paypalOrderId = paypalData.id;
        await order.save();

        return res.status(201).json({
            success: true,
            paymentMethod: "PAYPAL",
            orderId: order._id.toString(),
            url: approvalLink
        });

    } catch (error) {
        console.error("Checkout error:", error);

        return res.status(400).json({
            success: false,
            message: error.message || "Unable to process checkout."
        });
    }
};

<<<<<<< Updated upstream
// CAPTURE PAYPAL PAYMENT
=======
// ========================================
// CAPTURE AND VERIFY PAYPAL PAYMENT
// ========================================

>>>>>>> Stashed changes
const capturePayPalOrder = async (req, res) => {
    try {
        const orderId = String(req.query.orderId || "");
        const paypalToken = String(req.query.token || "");

        if (!orderId || !paypalToken) {
            return res.status(400).send(
                "Invalid PayPal return information."
            );
        }

        const order = await Order.findById(orderId);

        if (!order || order.paymentMethod !== "PAYPAL") {
            return res.status(404).send("Order not found.");
        }

        if (order.paymentStatus === "paid") {
            return res.redirect(
                `${process.env.FRONTEND_URL}/#/order/${order._id}`
            );
        }

        if (order.paypalOrderId !== paypalToken) {
            return res.status(400).send(
                "PayPal order verification failed."
            );
        }

        const accessToken = await getPayPalAccessToken();

        const response = await fetch(
            `${PAYPAL_BASE}/v2/checkout/orders/${encodeURIComponent(paypalToken)}/capture`,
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

            order.paymentStatus = "failed";
            await order.save();

            return res.status(400).send(
                "PayPal payment capture failed."
            );
        }

        const capture =
            captureData.purchase_units?.[0]?.payments?.captures?.[0];

        if (
            captureData.status !== "COMPLETED" ||
            capture?.status !== "COMPLETED" ||
            capture.amount?.currency_code !== order.currency ||
            Number(capture.amount?.value) !== Number(order.total)
        ) {
            order.paymentStatus = "failed";
            await order.save();

            return res.status(400).send(
                "Payment verification failed."
            );
        }

        order.paymentStatus = "paid";

        // Save PayPal capture reference
        order.paypalCaptureId = capture.id || "";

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

<<<<<<< Updated upstream
// GET ORDER DETAILS
=======
// ========================================
// CUSTOMER: TRACK ORDER USING ORDER NUMBER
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
                message: "Please enter your order number and email."
            });
        }

        const order = await Order.findOne({
            orderNumber,
            "customer.email": email
        }).select("-__v");

        if (!order) {
            return res.status(404).json({
                success: false,
                message: "No order found. Please check your details."
            });
        }

        return res.json({
            success: true,
            order: {
                orderNumber: order.orderNumber,
                items: order.items.map(item => ({
                    name: item.name,
                    image: item.image,
                    variant: item.variant,
                    price: item.price,
                    quantity: item.quantity
                })),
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
            message: "Unable to track your order."
        });
    }
};

// ========================================
// GET ORDER DETAILS
// ========================================

>>>>>>> Stashed changes
const getOrder = async (req, res) => {
    try {
        const order = await Order.findById(req.params.id).select("-__v");

        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Order not found."
            });
        }

        return res.json({
            success: true,
            order: {
                _id: order._id,
                orderNumber: order.orderNumber,
                items: order.items,
                subtotal: order.subtotal,
                shipping: order.shipping,
                tax: order.tax,
                discount: order.discount,
                total: order.total,
                currency: order.currency,
                paymentMethod: order.paymentMethod,
                paymentStatus: order.paymentStatus,
                orderStatus: order.orderStatus,
                createdAt: order.createdAt
            }
        });

    } catch (error) {
        console.error("Get order error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve order."
        });
    }
};

<<<<<<< Updated upstream
// ADMIN: ONLY VERIFIED / PAID ORDERS
=======
// ========================================
// ADMIN: ONLY PAID ORDERS
// ========================================

>>>>>>> Stashed changes
const getAllOrders = async (req, res) => {
    try {
        const orders = await Order.find({
            paymentStatus: "paid"
        })
            .sort({ createdAt: -1 })
            .select("-__v");

        return res.json({
            success: true,
            count: orders.length,
            orders
        });

    } catch (error) {
<<<<<<< Updated upstream
        console.error("Admin orders error:", error);
=======
        console.error("Admin paid orders error:", error);
>>>>>>> Stashed changes

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve verified orders."
        });
    }
};

<<<<<<< Updated upstream
// ADMIN: GET PENDING BANK TRANSFERS
=======
// ========================================
// ADMIN: PENDING BANK TRANSFERS
// ========================================

>>>>>>> Stashed changes
const getPendingBankTransfers = async (req, res) => {
    try {
        const orders = await Order.find({
            paymentMethod: "BANK_TRANSFER",
            paymentStatus: "pending"
        })
            .sort({ createdAt: -1 })
            .select("-__v");
<<<<<<< Updated upstream

        return res.json({
            success: true,
            count: orders.length,
            orders
        });

    } catch (error) {
        console.error(
            "Pending bank transfers error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve pending bank transfers."
        });
    }
};

// ADMIN: VERIFY BANK TRANSFER
const verifyBankTransfer = async (req, res) => {
    try {
        const order = await Order.findOne({
            _id: req.params.id,
            paymentMethod: "BANK_TRANSFER",
            paymentStatus: "pending"
        });

        if (!order) {
            return res.status(404).json({
                success: false,
                message:
                    "Pending bank transfer not found or already processed."
            });
        }

        // Only verify after checking the actual bank account.
        order.paymentStatus = "paid";

        if (order.orderStatus === "placed") {
            order.orderStatus = "confirmed";
        }

        await order.save();

        return res.json({
            success: true,
            message:
                "Bank transfer verified successfully. Order is now visible in Orders.",
            order
        });

    } catch (error) {
        console.error(
            "Bank transfer verification error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Unable to verify bank transfer."
        });
    }
};

// ADMIN DASHBOARD STATISTICS
const getDashboardStats = async (req, res) => {
    try {
        const [
            totalOrders,
            paidOrders,
            pendingOrders,
            failedOrders,
            refundedOrders
        ] = await Promise.all([
            Order.countDocuments(),
            Order.countDocuments({ paymentStatus: "paid" }),
            Order.countDocuments({ paymentStatus: "pending" }),
            Order.countDocuments({ paymentStatus: "failed" }),
            Order.countDocuments({ paymentStatus: "refunded" })
=======

        return res.json({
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
        const order = await Order.findOneAndUpdate(
            {
                _id: req.params.id,
                paymentMethod: "BANK_TRANSFER",
                paymentStatus: "pending"
            },
            {
                $set: {
                    paymentStatus: "paid",
                    orderStatus: "confirmed"
                }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!order) {
            return res.status(404).json({
                success: false,
                message:
                    "Pending bank transfer not found. It may already be verified."
            });
        }

        return res.json({
            success: true,
            message:
                "Bank transfer verified. The order is now visible in Orders.",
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
// ADMIN DASHBOARD STATISTICS
// ========================================

const getDashboardStats = async (req, res) => {
    try {
        const [
            paidOrders,
            pendingBankTransfers,
            pendingOther,
            failedOrders,
            refundedOrders
        ] = await Promise.all([
            Order.countDocuments({
                paymentStatus: "paid"
            }),

            Order.countDocuments({
                paymentMethod: "BANK_TRANSFER",
                paymentStatus: "pending"
            }),

            Order.countDocuments({
                paymentStatus: "pending",
                paymentMethod: { $ne: "BANK_TRANSFER" }
            }),

            Order.countDocuments({
                paymentStatus: "failed"
            }),

            Order.countDocuments({
                paymentStatus: "refunded"
            })
>>>>>>> Stashed changes
        ]);

        return res.json({
            success: true,
            stats: {
                totalOrders: paidOrders,
                paidOrders,
                pendingOrders: pendingBankTransfers + pendingOther,
                pendingBankTransfers,
                failedOrders,
                refundedOrders
            }
        });

    } catch (error) {
        console.error("Dashboard stats error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve dashboard statistics."
        });
    }
};

<<<<<<< Updated upstream
// ADMIN: UPDATE ORDER DELIVERY STATUS
=======
// ========================================
// ADMIN: UPDATE ORDER STATUS
// ========================================

>>>>>>> Stashed changes
const updateOrderStatus = async (req, res) => {
    try {
        const { status } = req.body;

        const allowedStatuses = [
            "placed",
            "confirmed",
            "processing",
            "shipped",
            "out_for_delivery",
            "delivered",
            "cancelled"
        ];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid order status."
            });
        }

<<<<<<< Updated upstream
        const order = await Order.findOneAndUpdate(
            {
                _id: req.params.id,
                paymentStatus: "paid"
            },
            { orderStatus },
            {
                new: true,
                runValidators: true
            }
        );
=======
        const order = await Order.findById(req.params.id);
>>>>>>> Stashed changes

        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Verified order not found."
            });
        }

        if (order.paymentStatus !== "paid") {
            return res.status(400).json({
                success: false,
                message: "Only paid orders can be updated."
            });
        }

        order.orderStatus = status;
        await order.save();

        return res.json({
            success: true,
            message: "Order status updated successfully.",
            order
        });

    } catch (error) {
<<<<<<< Updated upstream
        console.error(
            "Update order status error:",
            error
        );
=======
        console.error("Update order status error:", error);
>>>>>>> Stashed changes

        return res.status(500).json({
            success: false,
            message: "Unable to update order status."
        });
    }
};

<<<<<<< Updated upstream
// EXPORT ALL FUNCTIONS
=======
// ========================================
// EXPORT CONTROLLER FUNCTIONS
// ========================================

>>>>>>> Stashed changes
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
