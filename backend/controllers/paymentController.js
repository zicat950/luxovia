// ============================================================
// LUXOVIA - PAYMENT CONTROLLER
// PayPal + International Bank Transfer
// ============================================================

const getPaymentConfig = async (req, res) => {
    try {
        const country = String(
            req.query.country || "IN"
        ).trim().toUpperCase();

        const currency = String(
            req.query.currency || "INR"
        ).trim().toUpperCase();

        // PayPal-supported currencies for this integration.
        // INR is intentionally excluded.
        const PAYPAL_CURRENCIES = [
            "USD",
            "EUR",
            "GBP",
            "CAD",
            "AUD",
            "JPY",
            "CHF",
            "SGD",
            "HKD",
            "NZD",
            "SEK",
            "DKK",
            "NOK",
            "PLN",
            "CZK",
            "HUF",
            "ILS",
            "MXN",
            "BRL",
            "PHP",
            "TWD",
            "THB",
            "MYR",
            "AED"
        ];

        const methods = [];

        // ----------------------------------------------------
        // 1. PAYPAL
        // ----------------------------------------------------

        if (PAYPAL_CURRENCIES.includes(currency)) {
            methods.push({
                id: "PAYPAL",
                label: "Pay securely with PayPal",
                description:
                    "Pay using your PayPal account or an eligible debit or credit card."
            });
        }

        // ----------------------------------------------------
        // 2. BANK TRANSFER
        // Available for all delivery countries.
        // Transfers are made to the Indian business account.
        // ----------------------------------------------------

        methods.push({
            id: "BANK_TRANSFER",
            label: "Direct Bank Transfer",
            description:
                "Transfer your payment directly to the official LUXOVIA LLP business bank account."
        });

        // ----------------------------------------------------
        // 3. BANK DETAILS FROM BACKEND ENVIRONMENT
        // ----------------------------------------------------

        const bankDetails = {
            accountHolder:
                process.env.BANK_ACCOUNT_NAME || "",

            bankName:
                process.env.BANK_NAME || "",

            accountNumber:
                process.env.BANK_ACCOUNT_NUMBER || "",

            ifsc:
                process.env.BANK_IFSC || "",

            swiftBic:
                process.env.BANK_SWIFT || "",

            micr:
                process.env.BANK_MICR || "",

            branch:
                process.env.BANK_BRANCH || "",

            accountType:
                process.env.BANK_ACCOUNT_TYPE || "Current Account",

            country: "India",
            currency: "INR"
        };

        // Check whether the required bank details are configured.
        const bankConfigured = Boolean(
            bankDetails.accountHolder &&
            bankDetails.bankName &&
            bankDetails.accountNumber &&
            bankDetails.ifsc &&
            bankDetails.branch
        );

        if (!bankConfigured) {
            console.error(
                "LUXOVIA bank details are missing from backend environment variables."
            );
        }

        return res.status(200).json({
            success: true,

            country,
            currency,

            methods,

            bankDetails: bankConfigured
                ? bankDetails
                : null,

            paypalAvailable:
                PAYPAL_CURRENCIES.includes(currency),

            bankTransferAvailable: bankConfigured,

            bankTransferCurrency: "INR"
        });

    } catch (error) {
        console.error(
            "Payment configuration error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Unable to load payment configuration."
        });
    }
};

module.exports = {
    getPaymentConfig
};
