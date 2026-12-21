const getPaymentConfig = async (req, res) => {
    try {
        const country = String(
            req.query.country || "IN"
        ).toUpperCase();

        const currency = String(
            req.query.currency || (country === "IN" ? "INR" : "USD")
        ).toUpperCase();

        // Only two payment methods for every country.
        const methods = [
            {
                id: "PAYPAL",
                label: "Pay securely with PayPal",
                description: "Pay securely using your PayPal account or eligible card."
            },
            {
                id: "BANK_TRANSFER",
                label: "Direct Bank Transfer",
                description: "Transfer the order amount directly to our bank account."
            }
        ];

        const response = {
            success: true,
            methods,
            chargeCurrency: currency
        };

        // Bank transfer details are displayed worldwide.
        // The beneficiary account is an Indian SBI account.
        response.bankDetails = {
            accountHolder: "Muhammed Shijil Nk",
            bankName: "State Bank of India",
            accountNumber: "41152856406",
            ifsc: "SBIN0070774",
            branch: "SBI Karuvarakundu",
            country: "India",
            currency: "INR",
            swiftBic: process.env.BANK_SWIFT_BIC || ""
        };

        return res.status(200).json(response);

    } catch (error) {
        console.error("Payment config error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to load payment methods."
        });
    }
};

module.exports = {
    getPaymentConfig
};