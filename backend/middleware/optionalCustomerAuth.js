const jwt = require("jsonwebtoken");

const optionalCustomerAuth = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        // Allow guest checkout
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            req.customerId = null;
            return next();
        }

        const token = authHeader.split(" ")[1];

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        if (decoded.type !== "customer") {
            req.customerId = null;
            return next();
        }

        req.customerId = decoded.id;

        return next();

    } catch (error) {
        req.customerId = null;
        return next();
    }
};

module.exports = optionalCustomerAuth;