const path = require("path");
const mongoose = require("mongoose");
const User = require("../src/models/user");

require("dotenv").config({ path: path.resolve(__dirname, "..", ".env") });

const promoteAdmin = async () => {
    const emailId = process.argv[2]?.trim().toLowerCase();
    if (!emailId || process.argv.length !== 3) {
        throw new Error("Usage: npm run admin:promote -- <account-email>");
    }
    if (!process.env.DB_CONNECT_STRING) {
        throw new Error("DB_CONNECT_STRING is missing from Backend/.env");
    }

    await mongoose.connect(process.env.DB_CONNECT_STRING);
    try {
        const user = await User.findOne({ emailId }).select("_id role");
        if (!user) {
            throw new Error(`No account found for ${emailId}`);
        }
        if (user.role === "admin" || user.role === "superadmin") {
            console.log(`${emailId} already has the ${user.role} role.`);
            return;
        }

        const existingAdmin = await User.exists({ role: { $in: ["admin", "superadmin"] } });
        if (existingAdmin) {
            throw new Error("An admin already exists. Use an existing admin account to manage admins.");
        }

        user.role = "admin";
        await user.save();
        console.log(`${emailId} is now an admin. Refresh the app or sign out and sign back in to refresh the profile.`);
    } finally {
        await mongoose.disconnect();
    }
};

promoteAdmin().catch((error) => {
    console.error("Admin provisioning failed:", error.message);
    process.exitCode = 1;
});
