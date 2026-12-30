const Order = require("../models/order");
const Product = require("../models/product");
const STATIC_PRODUCTS = require("../config/staticCatalogue");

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
};

// ========================================
// PAYPAL ACCESS TOKEN
// ========================================

const getPayPalAccessToken = async () => {
    const clientId = process.env.PAYPAL_CLIENT_ID;
    const clientSecret = process.env.PAYPAL_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
        throw new Error("PayPal credentials are missing.");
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
        console.error("PayPal authentication error:", data);
        throw new Error("Unable to authenticate with PayPal.");
    }

    return data.access_token;
};

// ========================================
// SHIPPING CALCULATION
// ========================================

const calculateShipping = (country, shippingMethod, subtotal) => {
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
        item => item.countries.includes(country)
    ) || {
        freeOver: 9999,
        standard: 1499,
        express: 2999
    };

    if (subtotal >= zone.freeOver) {
        return 0;
    }

    if (!["standard", "express"].includes(shippingMethod)) {
        throw new Error("Invalid shipping method.");
    }

    return zone[shippingMethod];
};

// ========================================
// BUILD AND VALIDATE ORDER ITEMS
// ========================================

const buildOrderItems = async (items) => {
    if (!Array.isArray(items) || items.length === 0) {
        throw new Error("Your cart is empty.");
    }

    if (items.length > 50) {
        throw new Error("Too many products in one order.");
    }

    const orderItems = [];
    let subtotal = 0;

    for (const item of items) {
        const id = String(
            item.id || item.productId || item._id || ""
        ).trim();

        const quantity = Number(
            item.qty ?? item.quantity
        );

        if (
            !id ||
            !Number.isSafeInteger(quantity) ||
            quantity < 1 ||
            quantity > 20
        ) {
            throw new Error("Invalid product or quantity.");
        }

        const staticProduct = STATIC_PRODUCTS.find(
            product => String(product.id) === id
        );

        if (staticProduct) {
            if (
                staticProduct.stock !== undefined &&
                staticProduct.stock < quantity
            ) {
                throw new Error(
                    `${staticProduct.name} has insufficient stock.`
                );
            }

            const price = Number(staticProduct.price);

            if (!Number.isFinite(price) || price < 0) {
                throw new Error("Invalid product price.");
            }

            orderItems.push({
                name: staticProduct.name,
                image: staticProduct.image || "",
                variant: String(item.variant || ""),
                price,
                quantity
            });

            subtotal += price * quantity;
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
            throw new Error(
                "One of your products is unavailable."
            );
        }

        if (product.stock < quantity) {
            throw new Error(
                `${product.name} has insufficient stock.`
            );
        }

        const price =
            Number(product.offerPrice) > 0
                ? Number(product.offerPrice)
                : Number(product.price);

        if (!Number.isFinite(price) || price < 0) {
            throw new Error(
                `Invalid price for ${product.name}.`
            );
        }

        const selectedVariant = String(item.variant || "");

        if (
            selectedVariant &&
            product.variants?.length &&
            !product.variants.includes(selectedVariant)
        ) {
            throw new Error(
                `Invalid variant for ${product.name}.`
            );
        }

        orderItems.push({
            productId: product._id,
            name: product.name,
            image: product.images?.[0] || product.image || "",
            variant: selectedVariant,
            price,
            quantity
        });

        subtotal += price * quantity;
    }

    return {
        items: orderItems,
        subtotal: roundMoney(subtotal, "INR")
    };
};

// ========================================
// CREATE CHECKOUT SESSION
// PAYPAL + BANK TRANSFER + COD
// ========================================

const createCheckoutSession = async (req, res) => {
    try {
        const {
            items,
            customer,
            shippingMethod,
            paymentMethod,
            displayCurrency,
            successUrl,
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

        const country = String(
            customer.country
        ).trim().toUpperCase();

        if (!/^[A-Z]{2}$/.test(country)) {
            return res.status(400).json({
                success: false,
                message: "Invalid delivery country."
            });
        }

        if (
            !["PAYPAL", "BANK_TRANSFER", "COD"].includes(
                paymentMethod
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment method."
            });
        }

        if (paymentMethod === "COD" && country !== "IN") {
            return res.status(400).json({
                success: false,
                message: "Cash on Delivery is available only in India."
            });
        }

        const currency = String(
            displayCurrency || "INR"
        ).trim().toUpperCase();

        if (
            paymentMethod === "PAYPAL" &&
            !PAYPAL_CURRENCIES.has(currency)
        ) {
            return res.status(400).json({
                success: false,
                message: `PayPal does not support ${currency} in this integration.`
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

        const needsConversion = currency !== "INR";

        const rates = needsConversion
            ? await getExchangeRates()
            : null;

        const rate = needsConversion
            ? Number(rates[currency])
            : 1;

        if (!Number.isFinite(rate) || rate <= 0) {
            throw new Error(
                "Exchange rate unavailable for selected currency."
            );
        }

        const chargeCurrency =
            paymentMethod === "COD" ? "INR" : currency;

        const chargeRate =
            paymentMethod === "COD" ? 1 : rate;

        const convertedSubtotal = roundMoney(
            subtotal * chargeRate,
            chargeCurrency
        );

        const shipping = roundMoney(
            shippingINR * chargeRate,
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

        const customerId =
            req.customerId ||
            req.customer?._id ||
            null;

        const order = await Order.create({
            orderNumber,
            customerId,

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
            orderStatus: "placed",

            trackingHistory: [{
                status: "placed",
                note: "Order placed successfully.",
                updatedAt: new Date()
            }]
        });

        const frontendUrl = String(
            process.env.FRONTEND_URL || successUrl || ""
        ).replace(/\/$/, "");

        const orderSuccessUrl =
            `${frontendUrl}/#/order/${order._id}`;

        if (paymentMethod === "COD") {
            return res.status(201).json({
                success: true,
                paymentMethod: "COD",
                orderId: order._id.toString(),
                orderNumber: order.orderNumber,
                paymentStatus: "pending",
                url: orderSuccessUrl
            });
        }

        if (paymentMethod === "BANK_TRANSFER") {
            return res.status(201).json({
                success: true,
                paymentMethod: "BANK_TRANSFER",
                orderId: order._id.toString(),
                orderNumber: order.orderNumber,
                total: order.total,
                currency: order.currency,
                paymentStatus: "pending",
                message: "Order placed. Complete your bank transfer. Payment will be confirmed after verification.",
                url: orderSuccessUrl
            });
        }

        const backendUrl = String(
            process.env.BACKEND_URL ||
            `http://127.0.0.1:${process.env.PORT || 5000}`
        ).replace(/\/$/, "");

        if (!frontendUrl || !cancelUrl) {
            throw new Error(
                "Checkout return URLs are not configured."
            );
        }

        const accessToken = await getPayPalAccessToken();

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

                            description:
                                `LUXOVIA order ${order.orderNumber}`,

                            amount: {
                                currency_code: chargeCurrency,
                                value: total.toFixed(
                                    ZERO_DECIMAL.has(chargeCurrency)
                                        ? 0
                                        : 2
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
            console.error(
                "PayPal create order error:",
                paypalData
            );

            throw new Error(
                paypalData.message ||
                "Unable to create PayPal checkout."
            );
        }

        const approvalLink = paypalData.links?.find(
            link => link.rel === "approve"
        )?.href;

        if (!approvalLink) {
            throw new Error(
                "PayPal approval link was not returned."
            );
        }

        order.paypalOrderId = paypalData.id;
        await order.save();

        return res.status(201).json({
            success: true,
            paymentMethod: "PAYPAL",
            orderId: order._id.toString(),
            orderNumber: order.orderNumber,
            url: approvalLink,
            approvalUrl: approvalLink
        });

    } catch (error) {
        console.error("Checkout error:", error);

        return res.status(400).json({
            success: false,
            message: error.message || "Unable to process checkout."
        });
    }
};
// ========================================
// CAPTURE AND VERIFY PAYPAL PAYMENT
// ========================================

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
                "PayPal verification failed."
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
            captureData.purchase_units?.[0]
                ?.payments?.captures?.[0];

        if (
            captureData.status !== "COMPLETED" ||
            capture?.status !== "COMPLETED" ||
            capture.amount?.currency_code !== order.currency ||
            Math.abs(
                Number(capture.amount?.value) -
                Number(order.total)
            ) > (ZERO_DECIMAL.has(order.currency) ? 0 : 0.01)
        ) {
            order.paymentStatus = "failed";
            await order.save();

            return res.status(400).send(
                "Payment verification failed."
            );
        }

        order.paymentStatus = "paid";
        order.orderStatus = "confirmed";
        order.paypalCaptureId = capture.id;

        order.trackingHistory.push({
            status: "confirmed",
            note: "PayPal payment confirmed successfully.",
            updatedAt: new Date()
        });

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
// Order Number + Email
// ========================================

const trackOrder = async (req, res) => {
    try {
        const orderNumber = String(
            req.body.orderNumber || ""
        ).trim().toUpperCase();

        const email = String(
            req.body.email || ""
        ).trim().toLowerCase();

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

        return res.json({
            success: true,

            order: {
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

                courierName: order.courierName,
                trackingNumber: order.trackingNumber,
                trackingUrl: order.trackingUrl,
                estimatedDelivery: order.estimatedDelivery,

                trackingHistory: order.trackingHistory,

                createdAt: order.createdAt,
                updatedAt: order.updatedAt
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

                courierName: order.courierName,
                trackingNumber: order.trackingNumber,
                trackingUrl: order.trackingUrl,
                estimatedDelivery: order.estimatedDelivery,

                trackingHistory: order.trackingHistory,

                createdAt: order.createdAt,
                updatedAt: order.updatedAt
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

        return res.json({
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

        if (order.paymentStatus !== "pending") {
            return res.status(400).json({
                success: false,
                message: "This payment cannot be verified."
            });
        }

        order.paymentStatus = "paid";
        order.orderStatus = "confirmed";

        order.trackingHistory.push({
            status: "confirmed",
            note: "Bank transfer verified successfully.",
            updatedAt: new Date()
        });

        await order.save();

        return res.json({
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

        return res.json({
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
// ADMIN: UPDATE ORDER STATUS + TRACKING
// ========================================

const updateOrderStatus = async (req, res) => {
    try {
        const {
            orderStatus,
            courierName,
            trackingNumber,
            trackingUrl,
            estimatedDelivery,
            note
        } = req.body;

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

        // Require confirmed payment, except COD orders.
        if (
            order.paymentStatus !== "paid" &&
            order.paymentMethod !== "COD"
        ) {
            return res.status(400).json({
                success: false,
                message: "Payment must be confirmed before updating this order."
            });
        }

        // Update courier information.
        if (courierName !== undefined) {
            order.courierName = String(courierName).trim();
        }

        if (trackingNumber !== undefined) {
            order.trackingNumber = String(trackingNumber).trim();
        }

        // Validate tracking URL.
        if (trackingUrl !== undefined) {
            const urlValue = String(trackingUrl).trim();

            if (urlValue) {
                try {
                    const parsedUrl = new URL(urlValue);

                    if (
                        !["http:", "https:"].includes(parsedUrl.protocol)
                    ) {
                        throw new Error("Invalid URL protocol.");
                    }

                } catch (error) {
                    return res.status(400).json({
                        success: false,
                        message: "Please enter a valid tracking URL."
                    });
                }
            }

            order.trackingUrl = urlValue;
        }

        // Update estimated delivery date.
        if (estimatedDelivery !== undefined) {
            if (!estimatedDelivery) {
                order.estimatedDelivery = null;
            } else {
                const deliveryDate = new Date(estimatedDelivery);

                if (Number.isNaN(deliveryDate.getTime())) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid estimated delivery date."
                    });
                }

                order.estimatedDelivery = deliveryDate;
            }
        }

        const statusChanged =
            order.orderStatus !== orderStatus;

        order.orderStatus = orderStatus;

        // Add tracking history when status changes or a note is supplied.
        if (statusChanged || (note && String(note).trim())) {
            order.trackingHistory.push({
                status: orderStatus,
                note: String(note || "").trim(),
                updatedAt: new Date()
            });
        }

        await order.save();

        return res.json({
            success: true,
            message: "Order tracking updated successfully.",
            order
        });

    } catch (error) {
        console.error("Update order status error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update order tracking."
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