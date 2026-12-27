const jwt = require("jsonwebtoken");

const customerAuth = (req, res, next) => {
    try {
        // Check authorization header
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Authentication required. Please log in."
            });
        }

        // Extract token
        const token = authHeader.split(" ")[1];

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Authentication token is missing."
            });
        }

        // Check JWT secret
        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                success: false,
                message: "Server authentication is not configured."
            });
        }

        // Verify token
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // Validate customer token
        if (!decoded.id || decoded.type !== "customer") {
            return res.status(401).json({
                success: false,
                message: "Invalid customer authentication token."
            });
        }

        // Attach customer ID to request
        req.customerId = decoded.id;

        next();

    } catch (error) {
        console.error("Customer Authentication Error:", error.message);

        return res.status(401).json({
            success: false,
            message: "Your login session is invalid or expired. Please log in again."
        });
    }
};

module.exports = customerAuth;