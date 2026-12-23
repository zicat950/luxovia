const getPaymentConfig = async (req, res) => {
  try {
    const country = String(req.query.country || "IN").toUpperCase();

    const currency = String(
      req.query.currency || (country === "IN" ? "INR" : "USD")
    ).toUpperCase();

    // Available payment methods
    const methods = [
      {
        id: "PAYPAL",
        label: "Pay securely with PayPal",
        description:
          "Pay using your PayPal account or an eligible debit or credit card."
      },
      {
        id: "BANK_TRANSFER",
        label: "Direct Bank Transfer",
        description:
          "Transfer your payment directly to the official LUXOVIA LLP business account."
      }
    ];

    // LUXOVIA LLP Business Bank Account
    const bankDetails = {
      accountHolder: "M/S. LUXOVIA LLP",
      bankName: "The South Indian Bank Ltd.",
      accountNumber: "0671073000000673",
      ifsc: "SIBL0000671",
      micr: "671059803",
      branch: "Kasaragod, Kerala, India",
      accountType: "Current Account",
      country: "India",
      currency: "INR",
      swiftBic: "SOININ55XXX"
    };

    return res.status(200).json({
      success: true,
      country,
      currency,
      methods,
      bankDetails
    });

  } catch (error) {
    console.error("Payment configuration error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load payment configuration."
    });
  }
};

module.exports = {
  getPaymentConfig
};