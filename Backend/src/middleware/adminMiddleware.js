const User = require("../models/user");
const jwt = require("jsonwebtoken");
const redisClient = require("../config/redis")


const adminMiddleware = async (req, res, next) => {
    try {
        const token = req.cookies?.token;
        if (!token) {
            return res.status(401).json({ message: "Please sign in to continue." });
        }

        let payload;
        try {
            payload = jwt.verify(token, process.env.JWT_KEY);
        } catch {
            return res.status(401).json({ message: "Your session is invalid or expired. Please sign in again." });
        }

        if (!payload?._id) {
            return res.status(401).json({ message: "Your session is invalid. Please sign in again." });
        }
        const result = await User.findById(payload._id);
        if (!result) {
            return res.status(401).json({ message: "The account for this session no longer exists. Please sign in again." });
        }
        if (!["admin", "superadmin"].includes(result.role)) {
            return res.status(403).json({ message: "Admin access is required for this action." });
        }

        req.result = result;
        next();
    }
    catch (error) {
        console.error("Admin authorization failed:", error.message);
        res.status(500).json({ message: "Unable to verify admin access." });
    }
}

module.exports = adminMiddleware;
